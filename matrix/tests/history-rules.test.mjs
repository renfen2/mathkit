import test from 'node:test';
import assert from 'node:assert/strict';

import '../core/history-rules.js';
const R = globalThis.HistoryRules;

test('全 0 矩阵判定', () => {
  assert.equal(R.isZeroMatrix([[0, 0], [0, 0]]), true);
  assert.equal(R.isZeroMatrix([[0, 0], [0, 1]]), false);
  assert.equal(R.isZeroMatrix([[-0, 0], [0, -0]]), true);
});

test('一键插入的矩阵不进历史', () => {
  const m = [[1, 0], [0, 1]];
  assert.equal(R.shouldSaveInput(m, { preset: 'identity' }), false);
  assert.equal(R.shouldSaveInput(m, { preset: 'zeros' }), false);
  assert.equal(R.shouldSaveInput(m, { preset: null }), true);
  assert.equal(R.shouldSaveInput(m, {}), true);
});

test('全 0 矩阵不写历史', () => {
  assert.equal(R.shouldSaveInput([[0, 0], [0, 0]], { preset: null }), false);
});

test('普通矩阵正常写入', () => {
  assert.equal(R.shouldSaveInput([[1, 2], [3, 4]], { preset: null }), true);
});
