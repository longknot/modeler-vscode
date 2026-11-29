import assert from 'node:assert/strict';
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
  assert.ok(p.dependencies['modeler-v2'].startsWith('file:vendor/'));
  assert.equal(p.capabilities.untrustedWorkspaces.supported, 'limited');
  const lock = read('package-lock.json');
  assert.ok(lock.packages['node_modules/modeler-v2'].integrity);
});
