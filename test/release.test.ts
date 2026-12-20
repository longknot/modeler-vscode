import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
const { name, version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
const tag = `v${version}`;
const asset = `vsix=${name}-${version}.vsix`;

function metadata(event: string, ref: string) {
  return spawnSync(process.execPath, ['scripts/release-info.mjs'], {
    cwd: root,
    env: { ...process.env, GITHUB_EVENT_NAME: event, GITHUB_REF: ref },
    encoding: 'utf8',
  });
}

test('[VSC-R026] selects the extension VSIX and tag only on a matching tag push', () => {
  const release = metadata('push', `refs/tags/${tag}`);
  assert.equal(release.status, 0, release.stderr);
  assert.equal(release.stdout.trim(), `${asset}\ntag=${tag}`);
  for (const [event, ref] of [
    ['push', `refs/heads/${tag}`],
    ['push', 'refs/tags/snapshot'],
    ['pull_request', 'refs/pull/42/merge'],
    ['workflow_dispatch', `refs/tags/${tag}`],
  ] as const) {
    const check = metadata(event, ref);
    assert.equal(check.status, 0, check.stderr);
    assert.equal(check.stdout.trim(), asset);
  }
});

test('[VSC-R026] rejects version mismatches before publication', () => {
  const mismatch = metadata('push', `refs/tags/${tag}-other`);
  assert.notEqual(mismatch.status, 0);
  assert.ok(mismatch.stderr.includes(`Expected release tag ${tag}`));
});
