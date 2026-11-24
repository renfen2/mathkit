import test from 'node:test';
import assert from 'node:assert/strict';

import '../core/exact.js';
const E = globalThis.Exact;

test('整数与小数：分数形式', () => {
  assert.equal(E.formatExact(0.5), '1/2');
  assert.equal(E.formatExact(-0.5), '−1/2');
  assert.equal(E.formatExact(1 / 3), '1/3');
  assert.equal(E.formatExact(1.5), '3/2');
  assert.equal(E.formatExact(2), '2');
  assert.equal(E.formatExact(-3), '−3');
  assert.equal(E.formatExact(0), '0');
});

test('根号形式', () => {
  assert.equal(E.formatExact(Math.sqrt(2)), '√2');
  assert.equal(E.formatExact(Math.SQRT1_2), '√2/2');
  assert.equal(E.formatExact(Math.sqrt(6) / 2), '√6/2');
  assert.equal(E.formatExact(Math.sqrt(3) / 3), '√3/3');
  assert.equal(E.formatExact(-Math.sqrt(2)), '−√2');
  assert.equal(E.formatExact(Math.sqrt(8)), '2√2');
});

test('rationalize 识别 1/3', () => {
  const r = E.rationalize(0.333333333333);
  assert.equal(r.p, 1);
  assert.equal(r.q, 3);
});

test('无法精确表示时退回小数', () => {
  const s = E.formatExact(1.23456789123);
  assert.ok(!s.includes('√'));
  assert.ok(s.length > 0);
});

test('复数格式', () => {
  assert.equal(E.formatComplex({ re: 0, im: 0.5 }), '1/2i');
  assert.equal(E.formatComplex({ re: 0, im: -0.5 }), '−1/2i');
  assert.equal(E.formatComplex({ re: 1, im: Math.SQRT1_2 }), '1 + √2/2i');
  assert.equal(E.formatComplex({ re: 0, im: 0 }), '0');
  assert.equal(E.formatComplex(0.5), '1/2');
});
