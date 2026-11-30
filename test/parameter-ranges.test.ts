import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parameterRange } from '../src/parameter-ranges.js';
test('[VSC-R022] derives bounded, one-sided and unbounded numeric slider ranges', () => {
  assert.deepEqual(parameterRange('float', 0.4, 0, 2), { min: 0, max: 2, step: 'any' });
  assert.deepEqual(parameterRange('int', 3, 1.5, 9.5), { min: 2, max: 9, step: '1' });
  assert.deepEqual(parameterRange('float', 0), { min: -1, max: 1, step: 'any' });
  assert.deepEqual(parameterRange('int', 4), { min: 0, max: 8, step: '1' });
  assert.deepEqual(parameterRange('float', -5), { min: -10, max: 1, step: 'any' });
  assert.deepEqual(parameterRange('int', 4, 3), { min: 3, max: 8, step: '1' });
  assert.deepEqual(parameterRange('float', 4, null, 10), { min: 0, max: 10, step: 'any' });
});
test('[VSC-R022] keeps extreme slider endpoints finite and represents fixed ranges', () => {
  for (const current of [Number.MAX_VALUE, -Number.MAX_VALUE]) {
    const result = parameterRange('float', current);
    assert.ok(Number.isFinite(result.min) && Number.isFinite(result.max));
    assert.ok(result.min <= current && current <= result.max);
  }
  assert.deepEqual(parameterRange('float', 2, 2, 2), { min: 2, max: 2, step: 'any' });
});
