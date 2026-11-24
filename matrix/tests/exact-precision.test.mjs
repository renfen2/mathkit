import test from 'node:test';
import assert from 'node:assert/strict';

import '../core/exact.js';
const E = globalThis.Exact;

test('精确十进制：0.1 必须是 1/10，而不是连分数近似', () => {
  assert.equal(E.formatExact(0.1), '1/10');
  assert.equal(E.formatExact(0.2), '1/5');
  assert.equal(E.formatExact(0.3), '3/10');
  assert.equal(E.formatExact(0.25), '1/4');
  assert.equal(E.formatExact(1.5), '3/2');
  assert.equal(E.formatExact(-0.75), '−3/4');
});

test('精确十进制：rationalize 返回精确 p/q', () => {
  assert.deepEqual(E.rationalize(0.1, 2000, 1e-9), { p: 1, q: 10 });
  assert.deepEqual(E.rationalize(0.3, 2000, 1e-9), { p: 3, q: 10 });
  assert.deepEqual(E.rationalize(1.25, 2000, 1e-9), { p: 5, q: 4 });
});

test('不是有限小数的结果仍然由连分数兜底', () => {
  assert.equal(E.formatExact(1 / 3), '1/3');
  assert.equal(E.formatExact(2 / 3), '2/3');
  assert.equal(E.formatExact(1 / 7), '1/7');
});

test('根号形式不受影响', () => {
  assert.equal(E.formatExact(Math.sqrt(2)), '√2');
  assert.equal(E.formatExact(Math.SQRT1_2), '√2/2');
  assert.equal(E.formatExact(-Math.sqrt(2)), '−√2');
});
