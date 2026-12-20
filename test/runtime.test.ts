import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RuntimeEvent } from '../src/messages.js';
import { Runtime } from '../src/runtime.js';
const source = 'duration 2\nstartshape MAIN\nrule MAIN { R .9 G .7 B .2 BALL }';
function setup() {
  const events: RuntimeEvent[] = [];
  const runtime = new Runtime((e) => events.push(e));
  return { runtime, events };
}
test('[VSC-R004] isolated runtime compiles through the public engine and reports failures', async () => {
  const { runtime, events } = setup();
  await runtime.handle({ type: 'compile', revision: 1, source });
  assert.ok(events.some((e) => e.type === 'geometry'));
  assert.ok(events.some((e) => e.type === 'compiled' && e.ok));
  await runtime.handle({ type: 'compile', revision: 2, source: 'rule BAD {' });
  assert.ok(events.some((e) => e.type === 'compiled' && !e.ok && e.revision === 2));
  runtime.dispose();
});
test('[VSC-R005] changes parameters, camera and animation without editing source', async () => {
  const { runtime, events } = setup();
  const input =
    'param float radius = 1 [.1, 2]\nduration 2\nstartshape MAIN\nrule MAIN { R 1 BALL { s $radius } }';
  await runtime.handle({ type: 'compile', revision: 1, source: input });
  const before = events.filter((e) => e.type === 'frame').at(-1);
  await runtime.handle({ type: 'orbit', revision: 1, dx: 0.2, dy: 0.1 });
  assert.notDeepEqual(events.filter((e) => e.type === 'frame').at(-1), before);
  await runtime.handle({ type: 'params', revision: 1, params: { radius: 1.5 } });
  await runtime.handle({ type: 'seek', revision: 1, time: 1 });
  assert.ok(events.some((e) => e.type === 'progress' && e.time === 1));
  runtime.dispose();
});
test('[VSC-R006] font errors preserve an earlier binding and glyph compilation', async () => {
  const { runtime, events } = setup();
  const fs = await import('node:fs');
  await runtime.handle({
    type: 'font',
    source: '',
    revision: 1,
    bytes: Uint8Array.from(fs.readFileSync(new URL('./fixtures/profile.otf', import.meta.url)))
      .buffer,
  });
  assert.ok(events.some((e) => e.type === 'fontLoaded' && e.ok));
  await runtime.handle({ type: 'font', source: '', revision: 1, bytes: new ArrayBuffer(12) });
  assert.ok(events.some((e) => e.type === 'fontLoaded' && !e.ok));
  await runtime.handle({
    type: 'compile',
    revision: 2,
    source:
      'startshape MAIN\nrule MAIN { LINETO(P) { z 1 } }\nrule P { GLYPHS("local-font","B") CAP }',
  });
  assert.ok(events.some((e) => e.type === 'compiled' && e.ok && e.revision === 2));
  runtime.dispose();
});
test('[VSC-R007] exports actual binary STL and refuses export after a failed compile', async () => {
  const { runtime, events } = setup();
  await runtime.handle({ type: 'compile', revision: 1, source });
  await runtime.handle({
    type: 'export',
    revision: 1,
    format: 'stl',
    token: 'one',
    resolution: 128,
  });
  const data = events.find((e) => e.type === 'exportData');
  assert.ok(data?.type === 'exportData');
  assert.ok(data.bytes.byteLength > 84);
  await runtime.handle({ type: 'compile', revision: 2, source: 'rule BAD {' });
  await runtime.handle({
    type: 'export',
    revision: 2,
    format: 'stl',
    token: 'two',
    resolution: 128,
  });
  assert.ok(events.some((e) => e.type === 'error'));
  runtime.dispose();
});

test('[VSC-R003] [VSC-R006] font load compiles its latest source snapshot after manual edits', async () => {
  const { runtime, events } = setup();
  await runtime.handle({ type: 'compile', revision: 1, source });
  const fs = await import('node:fs');
  const bytes = Uint8Array.from(
    fs.readFileSync(new URL('./fixtures/profile.otf', import.meta.url)),
  ).buffer;
  await runtime.handle({ type: 'font', revision: 2, bytes, source: 'rule EDITED_BROKEN {' });
  assert.ok(events.some((e) => e.type === 'compiled' && !e.ok && e.revision === 2));
  assert.ok(!events.some((e) => e.type === 'compiled' && e.ok && e.revision === 2));
  runtime.dispose();
});
test('[VSC-R007] geometry changes cancel an outstanding PNG capture', async () => {
  const { runtime, events } = setup();
  await runtime.handle({ type: 'compile', revision: 1, source });
  const exporting = runtime.handle({
    type: 'export',
    revision: 1,
    format: 'png',
    token: 'stale',
    resolution: 128,
  });
  await runtime.handle({ type: 'params', revision: 2, params: {} });
  await exporting;
  assert.ok(!events.some((e) => e.type === 'exportData' && e.token === 'stale'));
  assert.ok(events.some((e) => e.type === 'compiled' && e.ok && e.revision === 2));
  runtime.dispose();
});

test('[VSC-R006] font binding after deleting source reports its missing startshape', async () => {
  const { runtime, events } = setup();
  await runtime.handle({ type: 'compile', revision: 1, source });
  const fs = await import('node:fs');
  const bytes = Uint8Array.from(
    fs.readFileSync(new URL('./fixtures/profile.otf', import.meta.url)),
  ).buffer;
  await runtime.handle({ type: 'font', revision: 2, bytes, source: '' });
  const result = events.find((e) => e.type === 'compiled' && e.revision === 2);
  assert.ok(result?.type === 'compiled' && !result.ok);
  assert.equal(result.issues[0]?.code, 'EVAL-E001');
  assert.ok(!events.some((e) => e.type === 'geometry' && e.revision === 2));
  runtime.dispose();
});

test('[VSC-R014] forwards material capabilities, retains them for params/fonts and clears them on source compile', async () => {
  const { runtime, events } = setup();
  const materialSource =
    'param float radius = 1 [.1, 2]\nstartshape MAIN\nrule MAIN { MATERIAL { basecolor .9 .7 .2 reflectivity .2 } BALL { s $radius } }';
  const capabilities = {
    contractVersion: 1 as const,
    technology: 'webgpu' as const,
    mode: 'path-traced' as const,
    supportedFeatures: ['shadows', 'progressive'] as const,
    enabledFeatures: ['shadows', 'progressive'] as const,
    supportedMaterialModels: ['surface-v1'],
  };
  const succeeded = () => events.some((e) => e.type === 'compiled' && e.ok);
  const rejected = () =>
    events.some((e) => e.type === 'error' && e.message.includes('does not support surface-v1'));
  try {
    await runtime.handle({ type: 'compile', revision: 1, source: materialSource, capabilities });
    assert.ok(succeeded(), JSON.stringify(events.filter((e) => e.type === 'error')));
    assert.ok(
      events.some(
        (e) => e.type === 'geometry' && e.buffers.materialIds?.some((id) => id !== 0xffffffff),
      ),
    );
    events.length = 0;
    await runtime.handle({ type: 'params', revision: 2, params: { radius: 1.5 } });
    assert.ok(succeeded());
    events.length = 0;
    const fs = await import('node:fs');
    const bytes = Uint8Array.from(
      fs.readFileSync(new URL('./fixtures/profile.otf', import.meta.url)),
    ).buffer;
    await runtime.handle({ type: 'font', revision: 3, source: materialSource, bytes });
    assert.ok(succeeded());
    events.length = 0;
    await runtime.handle({ type: 'compile', revision: 4, source: materialSource });
    assert.ok(rejected(), 'missing capabilities must clear earlier material support');
    events.length = 0;
    await runtime.handle({ type: 'compile', revision: 5, source: materialSource, capabilities });
    assert.ok(succeeded());
    events.length = 0;
    await runtime.handle({
      type: 'compile',
      revision: 6,
      source: materialSource,
      capabilities: { ...capabilities, supportedMaterialModels: [] },
    });
    assert.ok(rejected(), 'new descriptor must replace earlier material support');
  } finally {
    runtime.dispose();
  }
});

test('[VSC-R017] bundled worker chains piece exits and seeks continuation camera tracks deterministically', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('./fixtures/continuation.mdg', import.meta.url), 'utf8');
  const { runtime, events } = setup();
  try {
    await runtime.handle({ type: 'compile', revision: 1, source });
    const result = events.find((e) => e.type === 'compiled');
    assert.ok(result?.type === 'compiled' && result.ok, JSON.stringify(result));
    assert.equal(result.state?.duration, 2);
    const geometry = events.find((e) => e.type === 'geometry');
    assert.ok(geometry?.type === 'geometry');
    let minZ = Number.POSITIVE_INFINITY;
    let maxZ = Number.NEGATIVE_INFINITY;
    for (let i = 2; i < geometry.buffers.positions.length; i += 4) {
      minZ = Math.min(minZ, geometry.buffers.positions[i] ?? 0);
      maxZ = Math.max(maxZ, geometry.buffers.positions[i] ?? 0);
    }
    assert.ok(maxZ - minZ > 1.9 && maxZ - minZ < 2.3, `chained extent ${minZ}..${maxZ}`);
    const view = () => {
      const frame = events.filter((e) => e.type === 'frame').at(-1);
      assert.ok(frame?.type === 'frame');
      return [...frame.frame.viewProjection];
    };
    await runtime.handle({ type: 'seek', revision: 1, time: 0 });
    const start = view();
    await runtime.handle({ type: 'seek', revision: 1, time: 2 });
    assert.notDeepEqual(view(), start);
    await runtime.handle({ type: 'seek', revision: 1, time: 0 });
    assert.deepEqual(view(), start);
  } finally {
    runtime.dispose();
  }
});

test('[VSC-R004] [VSC-R014] sends only changed mixed parts over a seek and rechecks support on recompile', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('./fixtures/linked-motion.mdg', import.meta.url), 'utf8');
  const { runtime, events } = setup();
  try {
    await runtime.handle({ type: 'compile', revision: 1, source, supportsParts: true });
    const first = events.find((e) => e.type === 'parts');
    assert.ok(first?.type === 'parts' && first.parts.length === 2);
    assert.ok(first.parts.every(Boolean));
    const frame = events.find((e) => e.type === 'frame');
    assert.ok(frame?.type === 'frame');
    await runtime.handle({ type: 'seek', revision: 1, time: 2 });
    const next = events.filter((e) => e.type === 'parts').at(-1);
    assert.ok(next?.type === 'parts');
    assert.equal(next.parts[0], null);
    assert.ok(next.parts[1]);
    assert.notDeepEqual(next.parts[1].colors, first.parts[1]?.colors);
    assert.notDeepEqual(
      events.filter((e) => e.type === 'frame').at(-1)?.frame.bones,
      frame.frame.bones,
    );
    await runtime.handle({ type: 'params', revision: 2, params: {} });
    assert.ok(events.some((e) => e.type === 'parts' && e.revision === 2 && e.parts.every(Boolean)));
    await runtime.handle({ type: 'compile', revision: 3, source });
    assert.ok(
      events.some(
        (e) =>
          e.type === 'compiled' && e.revision === 3 && !e.ok && e.issues[0]?.code === 'ANIM-E006',
      ),
    );
  } finally {
    runtime.dispose();
  }
});
