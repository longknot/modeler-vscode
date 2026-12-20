import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { strFromU8, unzipSync } from 'fflate';
import { archivePath, engineId } from './engine-pin.mjs';
const manifest = JSON.parse(await readFile('package.json', 'utf8'));
const vsix = `${manifest.name}-${manifest.version}.vsix`;
assert.ok((await readdir('.')).includes(vsix));
const archive = unzipSync(new Uint8Array(await readFile(vsix)));
const listing = Object.keys(archive);
for (const entry of [
  'extension/dist/extension.cjs',
  'extension/dist/analysis-worker.cjs',
  'extension/media/preview.js',
  'extension/media/model-worker.js',
  'extension/media/preview.css',
  'extension/media/codicon.css',
  'extension/media/codicon.ttf',
  'extension/media/codicons-LICENSE.txt',
  'extension/media/codicons-LICENSE-CODE.txt',
  'extension/THIRD_PARTY_NOTICES.md',
])
  assert.ok(listing.includes(entry), `Missing ${entry}`);
assert.ok(!listing.some((path) => /node_modules|\/vendor\/|\/test\/|test-host|\/src\//.test(path)));
for (const [source, target] of [
  ['dist/codicon.css', 'codicon.css'],
  ['dist/codicon.ttf', 'codicon.ttf'],
  ['LICENSE', 'codicons-LICENSE.txt'],
  ['LICENSE-CODE', 'codicons-LICENSE-CODE.txt'],
])
  assert.deepEqual(
    Buffer.from(archive[`extension/media/${target}`]),
    await readFile(`node_modules/@vscode/codicons/${source}`),
    `Codicon asset mismatch: ${target}`,
  );
const info = JSON.parse(strFromU8(archive['extension/dist/build-info.json']));
assert.equal(info.engine, engineId);
assert.equal(
  info.sha256,
  createHash('sha256')
    .update(await readFile(archivePath))
    .digest('hex'),
);
const source = strFromU8(archive['extension/dist/extension.cjs']);
assert.ok(!source.includes('/projects/'));
assert.ok(!source.includes('../modeler-v2'));
console.log(
  `PASS [VSC-R009] [VSC-R010] [VSC-R023] inspected ${vsix}: ${listing.length} entries, no runtime sibling/test/dependency paths`,
);
