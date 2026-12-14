import test from 'node:test';
import assert from 'node:assert/strict';

/* core 模块是 UMD：在 ESM 环境下会挂到 globalThis */
import '../core/matrix.js';
const M = globalThis.MatrixCore;

const near = (a, b, eps = 1e-12) => Math.abs(a - b) <= eps;
const matNear = (A, B, eps = 1e-10) => {
  assert.equal(A.length, B.length, '行数不同');
  for (let i = 0; i < A.length; i++) {
    assert.equal(A[i].length, B[i].length, '列数不同');
    for (let j = 0; j < A[i].length; j++) {
      assert.ok(near(A[i][j], B[i][j], eps), `元素 (${i},${j}): ${A[i][j]} ≠ ${B[i][j]}`);
    }
  }
};

/* ---------------- 基础运算 ---------------- */

test('加减乘基本正确', () => {
  const A = [[1, 2], [3, 4]];
  const B = [[5, 6], [7, 8]];
  assert.deepEqual(M.add(A, B), [[6, 8], [10, 12]]);
  assert.deepEqual(M.sub(A, B), [[-4, -4], [-4, -4]]);
  assert.deepEqual(M.mul(A, B), [[19, 22], [43, 50]]);
});

test('非方阵相乘', () => {
  const A = [[1, 2, 3], [4, 5, 6]];       // 2×3
  const B = [[1, 2], [3, 4], [5, 6]];     // 3×2
  assert.deepEqual(M.mul(A, B), [[22, 28], [49, 64]]);  // 2×2
});

test('尺寸不匹配时报错', () => {
  assert.throws(() => M.add([[1, 2]], [[1, 2, 3]]), (e) => e.code === 'DIM_MISMATCH' && /尺寸相同/.test(e.message));
  assert.throws(() => M.mul([[1, 2]], [[1, 2]]), (e) => e.code === 'DIM_MISMATCH' && /列数 =.+行数/.test(e.message));
});

test('转置', () => {
  assert.deepEqual(M.transpose([[1, 2, 3], [4, 5, 6]]), [[1, 4], [2, 5], [3, 6]]);
});

/* ---------------- 行列式 ---------------- */

test('行列式', () => {
  assert.equal(M.det([[5]]), 5);
  assert.equal(M.det([[1, 2], [3, 4]]), -2);
  assert.equal(M.det([[1, 2, 3], [4, 5, 6], [7, 8, 10]]), -3);
  assert.equal(M.det([[1, 0, 0, 0], [0, 2, 0, 0], [0, 0, 3, 0], [0, 0, 0, 4]]), 24);
  assert.equal(M.det([[1, 2], [2, 4]]), 0);
});

test('非方阵求行列式报错', () => {
  assert.throws(() => M.det([[1, 2, 3], [4, 5, 6]]), (e) => e.code === 'NOT_SQUARE');
});

/* ---------------- 求逆 ---------------- */

test('求逆 2×2', () => {
  const inv = M.inverse([[1, 2], [3, 4]]);
  matNear(inv, [[-2, 1], [1.5, -0.5]]);
});

test('A × A⁻¹ = I（3×3）', () => {
  const A = [[2, 1, 0], [1, 3, 1], [0, 1, 2]];
  const inv = M.inverse(A);
  matNear(M.mul(A, inv), M.identity(3));
});

test('不可逆矩阵报错', () => {
  assert.throws(() => M.inverse([[1, 2], [2, 4]]), (e) => e.code === 'SINGULAR' && /行列式为 0/.test(e.message));
});

test('大于 5×5 用高斯-约当求逆（单位矩阵）', () => {
  const six = Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j) => (i === j ? 1 : 0)));
  matNear(M.inverse(six), six);
});

test('6×6 矩阵：A × A⁻¹ = I', () => {
  const A = [
    [4, 1, 0, 0, 0, 0],
    [1, 4, 1, 0, 0, 0],
    [0, 1, 4, 1, 0, 0],
    [0, 0, 1, 4, 1, 0],
    [0, 0, 0, 1, 4, 1],
    [0, 0, 0, 0, 1, 4]
  ];
  matNear(M.mul(A, M.inverse(A)), M.identity(6), 1e-9);
});

test('6×6 奇异矩阵求逆报错', () => {
  const six = M.identity(6);
  six[5] = six[0].slice();   // 第 6 行 = 第 1 行
  assert.throws(() => M.inverse(six), (e) => e.code === 'SINGULAR');
});

test('超过 10×10 求逆报不支持', () => {
  const eleven = Array.from({ length: 11 }, (_, i) => Array.from({ length: 11 }, (_, j) => (i === j ? 1 : 0)));
  assert.throws(() => M.inverse(eleven), (e) => e.code === 'UNSUPPORTED' && /最多支持 10×10/.test(e.message));
});

/* ---------------- 秩 ---------------- */

test('秩', () => {
  assert.equal(M.rank(M.identity(3)), 3);
  assert.equal(M.rank([[1, 2], [2, 4]]), 1);
  assert.equal(M.rank([[0, 0], [0, 0]]), 0);
  assert.equal(M.rank([[1, 2, 3], [4, 5, 6]]), 2);
  assert.equal(M.rank([[1, 2, 3], [2, 4, 6], [1, 1, 1]]), 2);
});

/* ---------------- 幂 ---------------- */

test('幂：0 次得单位矩阵', () => {
  assert.deepEqual(M.pow([[1, 2], [3, 4]], 0), M.identity(2));
});

test('幂：正整数', () => {
  const A = [[1, 1], [0, 1]];
  assert.deepEqual(M.pow(A, 3), [[1, 3], [0, 1]]);
});

test('幂：负整数先求逆', () => {
  const A = [[2, 0], [0, 4]];
  matNear(M.pow(A, -1), [[0.5, 0], [0, 0.25]]);
  matNear(M.mul(M.pow(A, -1), A), M.identity(2));
});

test('幂：非法参数', () => {
  assert.throws(() => M.pow([[1, 2], [3, 4]], 1.5), (e) => e.code === 'BAD_POWER');
  assert.throws(() => M.pow([[1, 2], [3, 4]], 100), (e) => e.code === 'BAD_POWER');
  assert.throws(() => M.pow([[1, 2, 3], [4, 5, 6]], 2), (e) => e.code === 'NOT_SQUARE');
});

/* ---------------- 关键场景：旋转矩阵的幂 = 角度放大 ---------------- */

test('旋转矩阵 R(30°) 的三次方 ≈ R(90°)', () => {
  const deg = Math.PI / 180;
  const c = Math.cos(30 * deg);
  const s = Math.sin(30 * deg);
  const R30 = [[c, -s], [s, c]];

  const R90 = [[Math.cos(90 * deg), -Math.sin(90 * deg)], [Math.sin(90 * deg), Math.cos(90 * deg)]];
  matNear(M.pow(R30, 3), R90, 1e-9);

  /* 4 次方 = 120°，5 次方 = 150° */
  const R120 = [[Math.cos(120 * deg), -Math.sin(120 * deg)], [Math.sin(120 * deg), Math.cos(120 * deg)]];
  matNear(M.pow(R30, 4), R120, 1e-9);
});

/* ---------------- 行最简形：高斯-约当消元 ---------------- */

test('行最简形：整数矩阵化为 RREF', () => {
  const A = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
  const r = M.rref(A);
  matNear(r, [[1, 0, -1], [0, 1, 2], [0, 0, 0]], 1e-9);
  assert.equal(M.rrefSteps(A).rank, 2);
});

test('行最简形：步骤包含交换、倍乘与消元，且末态正确', () => {
  const A = [[2, 4], [1, 3]];
  const steps = M.rrefSteps(A);
  assert.equal(steps.matrices[steps.matrices.length - 1][0][0], 1);
  assert.ok(steps.steps.some((x) => x.type === 'scale'));
  matNear(M.rref(A), M.identity(2), 1e-9);
});
