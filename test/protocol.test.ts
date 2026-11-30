import assert from 'node:assert/strict';
import { test } from 'node:test';
import { previewHtml } from '../src/html.js';
import { Binding, parseWebviewMessage, validateExport } from '../src/protocol.js';
test('[VSC-R003] [VSC-R007] edits invalidate exports even without live compilation', () => {
  const binding = new Binding();
  binding.update('file:///one.mdg', 1);
  const revision = binding.revision;
  binding.accept(revision);
  const ticket = binding.ticket('stl');
  assert.ok(ticket);
  binding.update('file:///one.mdg', 2);
  assert.equal(binding.matches(ticket), false);
  assert.equal(binding.ticket('stl'), null);
  binding.accept(revision);
  assert.equal(binding.valid, false);
  binding.clear();
  assert.equal(binding.uri, null);
});
test('[VSC-R007] validates binary structures, format and stale dialog authorization', () => {
  const stl = new Uint8Array(134);
  new DataView(stl.buffer).setUint32(80, 1, true);
  assert.equal(validateExport('stl', stl), true);
  assert.equal(validateExport('stl', new Uint8Array(84)), true);
  assert.equal(validateExport('stl', stl.slice(1)), false);
  assert.equal(validateExport('png', Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)), false);
  assert.equal(parseWebviewMessage({ type: 'export', path: '/etc/x', data: 'x' }), null);
  const b = new Binding();
  b.update('untitled:one', 1);
  b.accept(b.revision);
  const ticket = b.ticket('png');
  assert.ok(ticket);
  b.update('untitled:two', 1);
  assert.equal(b.matches(ticket), false);
});
test('[VSC-R008] rejects malformed messages and confines CSP to bundled assets', () => {
  for (const input of [
    null,
    {},
    { type: 'compiled', revision: -1, ok: true },
    { type: 'exportData', token: 'x', data: '!' },
    { type: 'openFont', path: '/etc/passwd' },
  ])
    assert.equal(parseWebviewMessage(input), null);
  const html = previewHtml({
    script: 'vscode-webview://media/preview.js',
    worker: 'vscode-webview://media/model-worker.js',
    style: 'vscode-webview://media/preview.css',
    codicons: 'vscode-webview://media/codicon.css',
    cspSource: 'vscode-webview://one',
    nonce: 'abc',
  });
  assert.ok(html.includes("default-src 'none'"));
  assert.ok(html.includes('worker-src blob:'));
  assert.ok(html.includes('font-src vscode-webview://one;'));
  assert.ok(!html.includes('unsafe-inline'));
  assert.ok(!html.includes('http:'));
  assert.ok(!html.includes('<script>'));
});

test('[VSC-R023] validates icon font diagnostics without accepting extra privileges', () => {
  assert.deepEqual(parseWebviewMessage({ type: 'iconStatus', loaded: true }), {
    type: 'iconStatus',
    loaded: true,
  });
  assert.deepEqual(parseWebviewMessage({ type: 'iconStatus', loaded: false }), {
    type: 'iconStatus',
    loaded: false,
  });
  for (const input of [
    { type: 'iconStatus' },
    { type: 'iconStatus', loaded: 'true' },
    { type: 'iconStatus', loaded: true, path: '/tmp/font.ttf' },
  ])
    assert.equal(parseWebviewMessage(input), null);
});
