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
  const pin = 'file:vendor/longknot-modeler-0.2.3.tgz';
  assert.equal(p.dependencies['@longknot/modeler'], pin);
  assert.equal(p.capabilities.untrustedWorkspaces.supported, 'limited');
  const lock = read('package-lock.json');
  assert.equal(lock.packages[''].dependencies['@longknot/modeler'], pin);
  const entry = lock.packages['node_modules/@longknot/modeler'];
  assert.equal(entry.version, '0.2.3');
  assert.equal(entry.resolved, pin);
  const bytes = readFileSync(new URL(`../${pin.slice(5)}`, import.meta.url));
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    '1746213458b4a1b59965b4904b17f581e00c601834ddf568c97f078bd412875c',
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
