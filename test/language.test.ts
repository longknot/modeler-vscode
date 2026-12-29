import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));
test('[VSC-R001] contributes modeler language, modern commands, snippets and syntax', () => {
  const p = read('package.json');
  assert.ok(p.contributes.languages[0].extensions.includes('.mdg'));
  const grammar = JSON.stringify(read('syntaxes/mdg.tmLanguage.json'));
  for (const word of ['CONTOUR', 'GLYPHS', 'MATERIAL']) assert.ok(grammar.includes(word));
  const config = read('language-configuration.json');
  assert.equal(config.comments.lineComment, '//');
  assert.ok(Object.keys(read('snippets/mdg.code-snippets')).length >= 4);
  assert.ok(
    p.contributes.commands.some((c: { command: string }) => c.command === 'modeler.preview'),
  );
});
test('[VSC-R009] bundles a pinned self-contained engine and declares restricted mode', () => {
  const p = read('package.json');
  assert.equal(p.version, '0.2.0');
  const pin = 'file:vendor/longknot-modeler-0.5.0.tgz';
  assert.equal(p.dependencies['@longknot/modeler'], pin);
  assert.equal(p.capabilities.untrustedWorkspaces.supported, 'limited');
  const lock = read('package-lock.json');
  assert.equal(lock.version, p.version);
  assert.equal(lock.packages[''].version, p.version);
  assert.equal(lock.packages[''].dependencies['@longknot/modeler'], pin);
  const entry = lock.packages['node_modules/@longknot/modeler'];
  assert.equal(entry.version, '0.5.0');
  assert.equal(entry.resolved, pin);
  const bytes = readFileSync(new URL(`../${pin.slice(5)}`, import.meta.url));
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    'aae1dd9a26489b5c689938d06749250913fb1a3edc2ff1c0bafcbfb01bf2f994',
  );
  assert.equal(entry.integrity, `sha512-${createHash('sha512').update(bytes).digest('base64')}`);
  const installed = read('node_modules/@longknot/modeler/package.json');
  assert.equal(installed.name, '@longknot/modeler');
  assert.equal(installed.version, entry.version);
});

test('[VSC-R023] pins official Codicons in the reproducible development lockfile', () => {
  const p = read('package.json');
  const version = p.devDependencies['@vscode/codicons'];
  assert.match(version ?? '', /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/);
  const installed = read('package-lock.json').packages['node_modules/@vscode/codicons'];
  assert.equal(installed.version, version);
  assert.ok(installed.integrity.startsWith('sha512-'));
});

test('[VSC-R001] [VSC-R002] exposes modeler.js 0.5 vocabulary and snippets', async () => {
  const { KEYWORDS } = await import('../src/catalog.js');
  const grammar = read('syntaxes/mdg.tmLanguage.json');
  assert.equal(read('package.json').displayName, 'modeler.js');
  assert.equal(grammar.name, 'modeler.js');
  const snippets = read('snippets/mdg.code-snippets');
  const text = JSON.stringify(grammar);
  for (const name of [
    'live',
    'fov',
    'cyclic',
    'sample',
    'reverse',
    'resample',
    'shared',
    'BEZIERTO',
    'ANCHOR',
    'profile',
    'solid',
    'union',
    'intersect',
    'difference',
    'xor',
  ]) {
    assert.ok(KEYWORDS[name], name);
    assert.ok(text.includes(name), name);
  }
  const { analyze } = await import('../src/analysis.js');
  const expand = (name: string) =>
    snippets[name].body
      .join('\n')
      .replace(/\$\{\d+:([^}]+)\}/g, '$1')
      .replaceAll('$0', '');
  const source = [
    expand('Named Material'),
    'startshape MAIN',
    'rule MAIN {',
    expand('Anchor'),
    'BALL }',
  ].join('\n');
  assert.deepEqual(analyze(source).issues, []);
});
