import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GeometryBuffers } from '@longknot/modeler';
import { previewFrame } from '../src/lighting.js';
const frame = { viewProjection: new Float32Array(16) };
const geometry = (materialIds?: Uint32Array) =>
  ({
    positions: new Float32Array([-1, -1, -1, 1, 1, 1, 1, 1]),
    ...(materialIds ? { materialIds } : {}),
  }) as GeometryBuffers;
test('[VSC-R013] preserves authored powers and converts only legacy studio lights for tracing', () => {
  const authored = {
    ...frame,
    lights: [{ position: [1, 2, 3] as const, color: [4, 5, 6] as const }],
  };
  assert.equal(previewFrame(authored, geometry(), true), authored);
  const raster = previewFrame(frame, geometry(), false);
  const traced = previewFrame(frame, geometry(), true);
  assert.equal(raster.lights?.[0]?.color[0], 0.9);
  assert.ok(Math.abs((traced.lights?.[0]?.color[0] ?? 0) - 0.9 * Math.PI * 50) < 1e-9);
  const studio = previewFrame(frame, geometry(new Uint32Array([0])), true);
  assert.deepEqual(studio.lights?.[0]?.color, [50, 50, 50]);
  const far = geometry();
  far.positions.fill(1e10);
  const capped = previewFrame(frame, far, true);
  assert.ok(capped.lights?.every((l) => l.color.every((c) => Math.abs(c) <= 1e6)));
  assert.equal(frame.viewProjection, traced.viewProjection);
});
