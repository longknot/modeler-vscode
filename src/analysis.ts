import type { Params } from '@longknot/modeler';
import { type Shape, lex, lowerProgram, parse } from '@longknot/modeler/language';
import type { Issue } from './messages.js';
import { MAX_SOURCE_BYTES } from './protocol.js';
export interface Declaration {
  name: string;
  kind: string;
  start: number;
  end: number;
  selectionStart: number;
  selectionEnd: number;
}
export interface Analysis {
  issues: Issue[];
  symbols: Declaration[];
  references: { name: string; start: number; end: number; material: boolean }[];
  duration: number;
}
export function analyze(source: string, params: Params = {}): Analysis {
  const result: Analysis = { issues: [], symbols: [], references: [], duration: 0 };
  if (new TextEncoder().encode(source).length > MAX_SOURCE_BYTES) {
    result.issues.push({
      code: 'VSC-E001',
      message: 'Source exceeds the 1MiB limit.',
      start: 0,
      end: 0,
    });
    return result;
  }
  const parsed = parse(source);
  if (!parsed.ok) {
    result.issues = parsed.diagnostics.map((d) => ({
      code: d.code,
      message: d.message,
      start: d.span.start,
      end: d.span.end,
    }));
    return result;
  }
  const { tokens } = lex(source);
  // Materials have their own namespace. Use the parser's exact reference spans,
  // including references inside nested invocations and repeats.
  const materials = new Set<number>();
  function collectMaterials(shape: Shape) {
    for (const item of shape.items) {
      if (item.kind === 'material' && item.reference) materials.add(item.reference.span.start);
      if ('body' in item && item.body) collectMaterials(item.body);
    }
  }
  let tokenIndex = 0;
  for (const statement of parsed.ast.statements) {
    if (statement.kind === 'directive' && statement.name === 'duration') {
      const v = statement.values[0];
      if (v?.kind === 'number') result.duration = v.value;
    }
    if (statement.kind === 'directive' || statement.kind === 'import') continue;
    if (statement.kind === 'rule') collectMaterials(statement.body);
    if (statement.kind === 'materialDeclaration' && statement.parent)
      materials.add(statement.parent.span.start);
    // Both streams are in source order. Scan only the declaration header.
    let selection = statement.span;
    while (tokenIndex < tokens.length) {
      const token = tokens[tokenIndex];
      if (!token || token.span.end > statement.span.end) break;
      tokenIndex++;
      if (
        token.span.start > statement.span.start &&
        token.kind === 'identifier' &&
        token.text === statement.name
      ) {
        selection = token.span;
        break;
      }
    }
    result.symbols.push({
      name: statement.name,
      kind: statement.kind,
      start: statement.span.start,
      end: statement.span.end,
      selectionStart: selection.start,
      selectionEnd: selection.end,
    });
  }
  const names = new Set(result.symbols.map((s) => s.name));
  const declarations = new Set(result.symbols.map((s) => s.selectionStart));
  result.references = tokens
    .filter((t) => t.kind === 'identifier' && names.has(t.text) && !declarations.has(t.span.start))
    .map((t) => ({
      name: t.text,
      start: t.span.start,
      end: t.span.end,
      material: materials.has(t.span.start),
    }));
  const lowered = lowerProgram(parsed.ast, source, { params });
  if (lowered.ok) result.duration = lowered.document.scene.settings.duration ?? 0;
  if (!lowered.ok)
    result.issues = lowered.diagnostics.map((d) => ({
      code: d.code,
      message: d.message,
      start: d.span?.start ?? 0,
      end: d.span?.end ?? 0,
    }));
  return result;
}
