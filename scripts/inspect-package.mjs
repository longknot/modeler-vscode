import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { strFromU8, unzipSync } from 'fflate';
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
  'extension/THIRD_PARTY_NOTICES.md',
])
  assert.ok(listing.includes(entry), `Missing ${entry}`);
assert.ok(!listing.some((path) => /node_modules|\/vendor\/|\/test\/|test-host|\/src\//.test(path)));
const source = strFromU8(archive['extension/dist/extension.cjs']);
assert.ok(!source.includes('/projects/'));
assert.ok(!source.includes('../modeler-v2'));
console.log(
  `PASS [VSC-R009] [VSC-R010] inspected ${vsix}: ${listing.length} entries, no runtime sibling/test/dependency paths`,
);
