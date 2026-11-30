import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installOrbit } from '../src/orbit.js';
test('[VSC-R011] matches webapp fractional orbit and inverted vertical motion at current CSS size', () => {
  const canvas = Object.assign(new EventTarget(), {
    clientWidth: 800,
    clientHeight: 400,
    setPointerCapture() {},
  });
  const deltas: number[][] = [];
  installOrbit(
    canvas as unknown as HTMLCanvasElement,
    (dx, dy) => deltas.push([dx, dy]),
    () => {},
  );
  const pointer = (type: string, x: number, y: number, id = 1, button = 0) =>
    canvas.dispatchEvent(
      Object.assign(new Event(type), {
        clientX: x,
        clientY: y,
        pointerId: id,
        button,
        isPrimary: true,
      }),
    );
  pointer('pointerdown', 0, 0, 1, 2);
  pointer('pointermove', 80, 40);
  assert.equal(deltas.length, 0);
  pointer('pointerdown', 0, 0);
  pointer('pointermove', 80, 40, 2);
  assert.equal(deltas.length, 0);
  pointer('pointermove', 80, 40);
  assert.deepEqual(deltas, [[0.1, -0.1]]);
  canvas.clientWidth = 400;
  canvas.clientHeight = 200;
  pointer('pointermove', 120, 60);
  assert.deepEqual(deltas[1], [0.1, -0.1]);
  for (const ending of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    pointer(ending, 120, 60);
    pointer('pointermove', 160, 80);
    assert.equal(deltas.length, 2);
    pointer('pointerdown', 120, 60);
  }
});
