import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyze } from '../src/analysis.js';
test('[VSC-R002] analyzes actual v2 declarations and diagnostic spans', () => {
  const good = analyze('startshape MAIN\nrule MAIN { BALL }');
  assert.deepEqual(good.issues, []);
  assert.equal(good.symbols[0]?.name, 'MAIN');
  const bad = analyze('startshape MAIN\nrule MAIN { BALL');
  assert.ok(bad.issues[0]?.code.startsWith('LANG-'));
  assert.ok((bad.issues[0]?.start ?? 0) > 0);
  const imported = analyze('import "other.mdg"\nstartshape MAIN\nrule MAIN {}');
  assert.equal(imported.issues[0]?.code, 'MOD-E001');
});
test('[VSC-R002] rejects over-limit source and indexes local references without comment matches', () => {
  assert.equal(analyze('x'.repeat(1048577)).issues[0]?.code, 'VSC-E001');
  const result = analyze('// MAIN\nstartshape MAIN\nrule MAIN { HELPER }\nrule HELPER { BALL }');
  assert.equal(result.symbols.length, 2);
  assert.ok(result.references.some((r) => r.name === 'HELPER'));
  assert.ok(result.references.every((r) => r.start > 6));
});

test('[VSC-R002] terminates timed-out and superseded Node analysis workers', async () => {
  const { AnalysisService } = await import('../src/analysis-service.js');
  const { fileURLToPath } = await import('node:url');
  const service = new AnalysisService(
    fileURLToPath(new URL('./fixtures/hang.cjs', import.meta.url)),
    30,
  );
  const first = service.run('one', 'source');
  const second = service.run('one', 'newer');
  assert.equal(await first, null);
  const result = await second;
  assert.equal(result?.issues[0]?.code, 'VSC-E002');
  service.dispose();
});

test('[VSC-R017] bundled analysis accepts continuation calls/repeats and diagnoses dangling markers', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('./fixtures/continuation.mdg', import.meta.url), 'utf8');
  const result = analyze(source);
  assert.deepEqual(result.issues, []);
  assert.ok(result.symbols.some((s) => s.name === 'COURSE'));
  const bad = analyze('startshape MAIN\nrule MAIN { BALL \\ }');
  assert.equal(bad.issues[0]?.code, 'LANG-E009');
});

test('[VSC-R001] [VSC-R002] recognizes spline keys, linked poses, inverse and retention controls', async () => {
  const { KEYWORDS } = await import('../src/catalog.js');
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('./fixtures/linked-motion.mdg', import.meta.url), 'utf8');
  const result = analyze(source);
  assert.deepEqual(result.issues, []);
  assert.ok(result.references.some((r) => r.name === 'GUIDE'));
  const grammar = await readFile(
    new URL('../syntaxes/mdg.tmLanguage.json', import.meta.url),
    'utf8',
  );
  for (const name of [
    'spline',
    'connect',
    'position',
    'rotation',
    'scale',
    'color',
    'weight',
    'rigid',
    'dynamic',
    'rigidchecks',
  ]) {
    assert.ok(KEYWORDS[name], name);
    assert.ok(grammar.includes(name), name);
  }
  assert.ok(grammar.includes('~'));
});

test('[VSC-R002] indexes expression bindings and separates material references from rule calls', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('./fixtures/modern.mdg', import.meta.url), 'utf8');
  const result = analyze(source);
  assert.deepEqual(result.issues, []);
  for (const name of ['FOLLOW', 'RIM', 'OUTLINE', 'BODY', 'GOLD']) {
    const symbol = result.symbols.find((s) => s.name === name);
    assert.ok(symbol, name);
    assert.equal(source.slice(symbol.selectionStart, symbol.selectionEnd), name);
  }
  assert.deepEqual(
    result.symbols.filter((s) => s.name === 'HELPER').map((s) => s.kind),
    ['materialDeclaration', 'rule'],
  );
  assert.deepEqual(
    result.references.filter((r) => r.material).map((r) => r.name),
    ['HELPER', 'GOLD'],
  );
});
