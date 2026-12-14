/* =========================================================
   matrix.js —— 矩阵计算引擎（纯函数，不依赖 DOM）
   浏览器：<script src="core/matrix.js"> → window.MatrixCore
   Node：  const MatrixCore = require('./core/matrix.js')
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MatrixCore = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  class MatrixError extends Error {
    constructor(code, message) {
      super(message);
      this.name = 'MatrixError';
      this.code = code;
    }
  }

  /* ---------------- 基础 ---------------- */

  function isMatrix(M) {
    if (!Array.isArray(M) || M.length === 0) return false;
    const n = M[0].length;
    if (!Array.isArray(M[0]) || n === 0) return false;
    return M.every(r => Array.isArray(r) && r.length === n &&
      r.every(v => typeof v === 'number' && Number.isFinite(v)));
  }

  function dims(M) {
    if (!isMatrix(M)) throw new MatrixError('BAD_MATRIX', '矩阵格式不正确');
    return { rows: M.length, cols: M[0].length };
  }

  function clone(M) {
    return M.map(r => r.slice());
  }

  function zeros(rows, cols) {
    return Array.from({ length: rows }, () => new Array(cols).fill(0));
  }

  function identity(n) {
    const I = zeros(n, n);
    for (let i = 0; i < n; i++) I[i][i] = 1;
    return I;
  }

  function isSquare(M) {
    return M.length === M[0].length;
  }

  function assertSquare(M, what) {
    if (!isSquare(M)) throw new MatrixError('NOT_SQUARE', `只有方阵可以${what}`);
  }

  function minor(M, skipRow, skipCol) {
    const out = [];
    for (let i = 0; i < M.length; i++) {
      if (i === skipRow) continue;
      const row = [];
      for (let j = 0; j < M[0].length; j++) {
        if (j === skipCol) continue;
        row.push(M[i][j]);
      }
      out.push(row);
    }
    return out;
  }

  /* ---------------- 四则运算 ---------------- */

  function add(A, B) {
    const a = dims(A), b = dims(B);
    if (a.rows !== b.rows || a.cols !== b.cols) {
      throw new MatrixError('DIM_MISMATCH',
        `加减法要求尺寸相同：A 是 ${a.rows}×${a.cols}，B 是 ${b.rows}×${b.cols}`);
    }
    return A.map((row, i) => row.map((v, j) => v + B[i][j]));
  }

  function sub(A, B) {
    const a = dims(A), b = dims(B);
    if (a.rows !== b.rows || a.cols !== b.cols) {
      throw new MatrixError('DIM_MISMATCH',
        `加减法要求尺寸相同：A 是 ${a.rows}×${a.cols}，B 是 ${b.rows}×${b.cols}`);
    }
    return A.map((row, i) => row.map((v, j) => v - B[i][j]));
  }

  function mul(A, B) {
    const a = dims(A), b = dims(B);
    if (a.cols !== b.rows) {
      throw new MatrixError('DIM_MISMATCH',
        `乘法要求左边的列数 = 右边的行数：A 是 ${a.rows}×${a.cols}，B 是 ${b.rows}×${b.cols}`);
    }
    const out = zeros(a.rows, b.cols);
    for (let i = 0; i < a.rows; i++) {
      for (let k = 0; k < a.cols; k++) {
        const aik = A[i][k];
        if (aik === 0) continue;
        for (let j = 0; j < b.cols; j++) out[i][j] += aik * B[k][j];
      }
    }
    return out;
  }

  function transpose(M) {
    const { rows, cols } = dims(M);
    const out = zeros(cols, rows);
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) out[j][i] = M[i][j];
    return out;
  }

  /* ---------------- 行列式 ---------------- */

  function detLU(M) {
    const n = M.length;
    const A = clone(M);
    let det = 1;
    let sign = 1;
    const scale = Math.max(...A.flat().map(v => Math.abs(v)), 1);
    const tol = 1e-12 * scale;

    for (let k = 0; k < n; k++) {
      let p = k, best = Math.abs(A[k][k]);
      for (let i = k + 1; i < n; i++) {
        const v = Math.abs(A[i][k]);
        if (v > best) { best = v; p = i; }
      }
      if (best <= tol) return 0;
      if (p !== k) { const t = A[p]; A[p] = A[k]; A[k] = t; sign = -sign; }
      det *= A[k][k];
      for (let i = k + 1; i < n; i++) {
        const f = A[i][k] / A[k][k];
        if (f === 0) continue;
        for (let j = k; j < n; j++) A[i][j] -= f * A[k][j];
      }
    }
    return det * sign;
  }

  function det(M) {
    dims(M);
    assertSquare(M, '求行列式');
    const n = M.length;
    if (n === 1) return M[0][0];
    if (n === 2) return M[0][0] * M[1][1] - M[0][1] * M[1][0];
    if (n === 3) {
      return M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1])
        - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0])
        + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
    }
    return detLU(M);
  }

  /* ---------------- 求逆（≤5×5 伴随矩阵法；>5×5 高斯-约当） ---------------- */

  const INVERSE_MAX = 5;        // 伴随矩阵法 / 动画的上限
  const INVERSE_HARD_MAX = 10;  // 绝对上限（界面最多 10×10）

  function inverseAdj(M) {
    const n = M.length;

    if (n === 1) {
      if (M[0][0] === 0) throw new MatrixError('SINGULAR', '该矩阵的行列式为 0，不可逆');
      return [[1 / M[0][0]]];
    }

    const d = det(M);
    if (!Number.isFinite(d) || Math.abs(d) < 1e-12) {
      throw new MatrixError('SINGULAR', '该矩阵的行列式为 0，不可逆');
    }

    /* 代数余子式矩阵 → 转置得伴随矩阵 → 除以行列式 */
    const cof = zeros(n, n);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const sign = (i + j) % 2 === 0 ? 1 : -1;
        cof[i][j] = sign * det(minor(M, i, j));
      }
    }
    const adj = transpose(cof);
    return adj.map(row => row.map(v => v / d));
  }

  /** 高斯-约当消元：[A | I] → [I | A⁻¹]，大矩阵更稳 */
  function inverseGaussJordan(M) {
    const n = M.length;
    const A = clone(M);
    const I = identity(n);
    const scale = Math.max(...A.flat().map(v => Math.abs(v)), 1);
    const tol = 1e-12 * scale;

    for (let k = 0; k < n; k++) {
      let p = k;
      let best = Math.abs(A[k][k]);
      for (let i = k + 1; i < n; i++) {
        const v = Math.abs(A[i][k]);
        if (v > best) { best = v; p = i; }
      }
      if (best <= tol) throw new MatrixError('SINGULAR', '该矩阵的行列式为 0，不可逆');

      if (p !== k) {
        let t = A[p]; A[p] = A[k]; A[k] = t;
        t = I[p]; I[p] = I[k]; I[k] = t;
      }

      const piv = A[k][k];
      for (let j = 0; j < n; j++) { A[k][j] /= piv; I[k][j] /= piv; }

      for (let i = 0; i < n; i++) {
        if (i === k) continue;
        const f = A[i][k];
        if (f === 0) continue;
        for (let j = 0; j < n; j++) {
          A[i][j] -= f * A[k][j];
          I[i][j] -= f * I[k][j];
        }
      }
    }
    return I;
  }

  function inverse(M) {
    const { rows: n, cols } = dims(M);
    if (n !== cols) throw new MatrixError('NOT_SQUARE', '只有方阵可以求逆');
    if (n > INVERSE_HARD_MAX) {
      throw new MatrixError('UNSUPPORTED', `求逆最多支持 ${INVERSE_HARD_MAX}×${INVERSE_HARD_MAX}`);
    }
    return n <= INVERSE_MAX ? inverseAdj(M) : inverseGaussJordan(M);
  }

  /* ---------------- 秩（行阶梯化） ---------------- */

  function rank(M) {
    const { rows: m, cols: n } = dims(M);
    const A = clone(M);
    const scale = Math.max(...A.flat().map(v => Math.abs(v)), 1);
    const tol = 1e-9 * scale;
    let r = 0;

    for (let c = 0; c < n && r < m; c++) {
      let p = r, best = Math.abs(A[r][c]);
      for (let i = r + 1; i < m; i++) {
        const v = Math.abs(A[i][c]);
        if (v > best) { best = v; p = i; }
      }
      if (best <= tol) continue;
      if (p !== r) { const t = A[p]; A[p] = A[r]; A[r] = t; }
      for (let i = r + 1; i < m; i++) {
        const f = A[i][c] / A[r][c];
        if (f === 0) continue;
        for (let j = c; j < n; j++) A[i][j] -= f * A[r][j];
      }
      r++;
    }
    return r;
  }

  /**
   * 阶梯化步骤（给动画用）
   * 返回 { steps, matrices, rank }
   * steps[i] 表示从 matrices[i] 变到 matrices[i+1] 的那一步：
   *   { type:'add', from, to, k }  → 第 to 行 += k × 第 from 行
   *   { type:'swap', a, b }        → 交换第 a、b 行
   */
  function echelonSteps(M) {
    const { rows: m, cols: n } = dims(M);
    const A = clone(M);
    const scale = Math.max(...A.flat().map(v => Math.abs(v)), 1);
    const tol = 1e-9 * scale;
    const steps = [];
    const matrices = [clone(A)];
    let r = 0;

    for (let c = 0; c < n && r < m; c++) {
      let p = r, best = Math.abs(A[r][c]);
      for (let i = r + 1; i < m; i++) {
        const v = Math.abs(A[i][c]);
        if (v > best) { best = v; p = i; }
      }
      if (best <= tol) continue;

      if (p !== r) {
        const t = A[p]; A[p] = A[r]; A[r] = t;
        steps.push({ type: 'swap', a: r, b: p });
        matrices.push(clone(A));
      }

      for (let i = r + 1; i < m; i++) {
        const f = A[i][c] / A[r][c];
        if (Math.abs(f) < 1e-12) continue;
        for (let j = c; j < n; j++) A[i][j] -= f * A[r][j];
        steps.push({ type: 'add', from: r, to: i, k: -f });
        matrices.push(clone(A));
      }
      r++;
    }

    return { steps, matrices, rank: r };
  }

  /**
   * 行最简形步骤（高斯-约当消元，给动画用）
   * steps 类型：
   *   { type:'swap', a, b }        → 交换两行
   *   { type:'scale', row, k }     → 第 row 行 × k
   *   { type:'add', from, to, k }  → 第 to 行 += k × 第 from 行
   */
  function rrefSteps(M) {
    const { rows: m, cols: n } = dims(M);
    const A = clone(M);
    const scale = Math.max(...A.flat().map(v => Math.abs(v)), 1);
    const tol = 1e-9 * scale;
    const steps = [];
    const matrices = [clone(A)];
    const pivots = [];
    let r = 0;

    for (let c = 0; c < n && r < m; c++) {
      let p = r, best = Math.abs(A[r][c]);
      for (let i = r + 1; i < m; i++) {
        const v = Math.abs(A[i][c]);
        if (v > best) { best = v; p = i; }
      }
      if (best <= tol) continue;

      if (p !== r) {
        const t = A[p]; A[p] = A[r]; A[r] = t;
        steps.push({ type: 'swap', a: r, b: p });
        matrices.push(clone(A));
      }

      pivots.push({ row: r, col: c });

      const pivot = A[r][c];
      if (Math.abs(pivot - 1) > 1e-12) {
        const k = 1 / pivot;
        for (let j = c; j < n; j++) A[r][j] *= k;
        steps.push({ type: 'scale', row: r, k });
        matrices.push(clone(A));
      }

      for (let i = 0; i < m; i++) {
        if (i === r) continue;
        const f = A[i][c];
        if (Math.abs(f) < 1e-12) continue;
        for (let j = c; j < n; j++) A[i][j] -= f * A[r][j];
        steps.push({ type: 'add', from: r, to: i, k: -f });
        matrices.push(clone(A));
      }
      r++;
    }

    return { steps, matrices, pivots, rank: r };
  }

  /** 行最简形（RREF） */
  function rref(M) {
    const result = rrefSteps(M);
    return result.matrices[result.matrices.length - 1];
  }

  /* ---------------- 幂 ---------------- */

  const POW_MAX = 99;

  function pow(M, n) {
    if (!Number.isInteger(n)) throw new MatrixError('BAD_POWER', '指数必须是整数');
    if (Math.abs(n) > POW_MAX) throw new MatrixError('BAD_POWER', `指数范围是 −${POW_MAX} ~ ${POW_MAX}`);
    dims(M);
    assertSquare(M, '求幂');

    if (n === 0) return identity(M.length);

    let base = n > 0 ? clone(M) : inverse(M);
    let e = Math.abs(n);
    let result = identity(M.length);
    while (e > 0) {
      if (e & 1) result = mul(result, base);
      e >>= 1;
      if (e) base = mul(base, base);
    }
    return result;
  }

  /* ---------------- 导出 ---------------- */

  return {
    MatrixError,
    isMatrix,
    dims,
    clone,
    zeros,
    identity,
    isSquare,
    minor,
    add,
    sub,
    mul,
    transpose,
    det,
    inverse,
    rank,
    echelonSteps,
    rrefSteps,
    rref,
    pow,
    INVERSE_MAX,
    POW_MAX
  };
});
