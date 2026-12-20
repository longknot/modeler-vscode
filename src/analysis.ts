import type { Params } from '@longknot/modeler';
import { lex, lowerProgram, parse } from '@longknot/modeler/language';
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
  references: { name: string; start: number; end: number }[];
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
  for (const statement of parsed.ast.statements) {
    if (statement.kind === 'directive' && statement.name === 'duration') {
      const v = statement.values[0];
      if (v?.kind === 'number') result.duration = v.value;
    }
    if (
      !['rule', 'param', 'isosurface', 'preset', 'selector'].includes(statement.kind) ||
      !('name' in statement)
    )
      continue;
    const name = tokens.find(
      (t) =>
        t.kind === 'identifier' &&
        t.text === statement.name &&
        t.span.start > statement.span.start &&
        t.span.end <= statement.span.end,
    );
    result.symbols.push({
      name: statement.name,
      kind: statement.kind,
      start: statement.span.start,
      end: statement.span.end,
      selectionStart: name?.span.start ?? statement.span.start,
      selectionEnd: name?.span.end ?? statement.span.end,
    });
  }
  const names = new Set(result.symbols.map((s) => s.name));
  result.references = tokens
    .filter(
      (t) =>
        t.kind === 'identifier' &&
        names.has(t.text) &&
        !result.symbols.some((s) => s.selectionStart === t.span.start),
    )
    .map((t) => ({ name: t.text, start: t.span.start, end: t.span.end }));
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
