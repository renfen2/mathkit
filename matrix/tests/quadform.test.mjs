import test from 'node:test';
import assert from 'node:assert/strict';

import '../core/quadform.js';
const Q = globalThis.QuadForm;

const near = (a, b, tol) => Math.abs(a - b) <= (tol || 1e-8);

function matNear(A, B, tol) {
  assert.equal(A.length, B.length);
  for (let i = 0; i < A.length; i++) {
    for (let j = 0; j < A.length; j++) {
      assert.ok(near(A[i][j], B[i][j], tol || 1e-8), `位置 (${i},${j}): ${A[i][j]} ≠ ${B[i][j]}`);
    }
  }
}

function checkCongruence(A, C, D, tol) {
  const r = Q.verify(A, C, D, tol);
  assert.ok(r.ok, `CᵀAC 与 D 不一致，最大误差 ${r.maxDiff}`);
}

/* ---------------- 对称判断 ---------------- */

test('isSymmetric', () => {
  assert.equal(Q.isSymmetric([[1, 2], [2, 1]]), true);
  assert.equal(Q.isSymmetric([[1, 2], [3, 1]]), false);
});

/* ---------------- 拉格朗日配方法 ---------------- */

test('配方：[[1,2],[2,1]]', () => {
  const A = [[1, 2], [2, 1]];
  const { C, D, lambda, steps } = Q.lagrangeForm(A);
  checkCongruence(A, C, D);
  assert.equal(lambda.length, 2);
  assert.ok(steps.length > 0);
});

test('配方：对角为 0 的 [[0,1],[1,0]]', () => {
  const A = [[0, 1], [1, 0]];
  const { C, D, lambda } = Q.lagrangeForm(A);
  checkCongruence(A, C, D);
  /* 标准型一正一负（系数可缩放，实规范形才化成 ±1） */
  const d = D.map((r, i) => r[i]).sort((a, b) => b - a);
  assert.ok(d[0] > 0 && d[1] < 0);
  const rc = Q.realCanonical(C, lambda);
  const rd = rc.D.map((r, i) => r[i]).sort((a, b) => b - a);
  assert.ok(near(rd[0], 1) && near(rd[1], -1));
});

test('配方：3×3 对角为 0', () => {
  const A = [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, 2]
  ];
  const { C, D } = Q.lagrangeForm(A);
  checkCongruence(A, C, D);
});

test('配方：单位矩阵不变', () => {
  const A = Q.identity(3);
  const { D } = Q.lagrangeForm(A);
  matNear(D, Q.identity(3));
});

test('配方：一般 3×3', () => {
  const A = [
    [2, 1, 0],
    [1, 2, 1],
    [0, 1, 2]
  ];
  const { C, D } = Q.lagrangeForm(A);
  checkCongruence(A, C, D);
  /* 标准型系数个数 = 矩阵阶数 */
  assert.equal(D.length, 3);
});

/* ---------------- 惯性指数 ---------------- */

test('惯性指数', () => {
  assert.deepEqual(Q.inertia([2, -1, 0, 3]), { p: 2, q: 1, r: 1, rank: 3 });
  assert.deepEqual(Q.inertia([0, 0]), { p: 0, q: 0, r: 2, rank: 0 });
});

/* ---------------- 实 / 复规范形 ---------------- */

test('实规范形：系数变成 ±1/0', () => {
  const A = [[2, 1], [1, 2]];
  const { C, D, lambda } = Q.lagrangeForm(A);
  const rc = Q.realCanonical(C, lambda);
  const d = rc.D.map((r, i) => r[i]);
  d.forEach(v => assert.ok(v === 1 || v === -1 || v === 0));
  checkCongruence(A, rc.C, rc.D);
});

test('复规范形：系数变成 1/0，负数对应列为纯虚', () => {
  const A = [[0, 1], [1, 0]];
  const { C, lambda } = Q.lagrangeForm(A);
  const cc = Q.complexCanonical(C, lambda);
  const d = cc.D.map((r, i) => r[i]);
  d.forEach(v => assert.ok(v === 1 || v === 0));
  const imag = cc.C.some(row => row.some(v => Math.abs(v.im) > 1e-12));
  assert.ok(imag, '复规范形的 C 应出现虚部');
});

/* ---------------- 行列变换法 ---------------- */

test('行列变换：[[1,2],[2,1]]', () => {
  const A = [[1, 2], [2, 1]];
  const { C, D, steps } = Q.congruenceForm(A);
  checkCongruence(A, C, D);
  assert.ok(steps.length > 0);
});

test('行列变换：对角为 0 的 [[0,1],[1,0]]', () => {
  const A = [[0, 1], [1, 0]];
  const { C, D } = Q.congruenceForm(A);
  checkCongruence(A, C, D);
});

test('行列变换：3×3 混合', () => {
  const A = [
    [0, 2, 0],
    [2, 0, 1],
    [0, 1, 3]
  ];
  const { C, D } = Q.congruenceForm(A);
  checkCongruence(A, C, D);
});

test('行列变换：零矩阵', () => {
  const A = [[0, 0], [0, 0]];
  const { C, D } = Q.congruenceForm(A);
  assert.deepEqual(D, [[0, 0], [0, 0]]);
  assert.ok(C);
});

/* ---------------- verify ---------------- */

test('verify 能识别不一致', () => {
  const A = [[1, 2], [2, 1]];
  const ok = Q.verify(A, Q.identity(2), [[1, 0], [0, 1]], 1e-6);
  assert.equal(ok.ok, false);
  assert.ok(ok.maxDiff > 0.5);
});
