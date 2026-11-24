/* =========================================================
   quadform.js —— 二次型化简（纯逻辑，可单测）
   ---------------------------------------------------------
   输入：对称矩阵 A（二次型 xᵀAx 的矩阵）

   两种方法：
     1) 拉格朗日配方法：逐步配方，x = Cy，CᵀAC = diag(d1,d2,...)
     2) 行列变换法：[A|E] 做配对的行/列运算（合同变换），CᵀAC = diag

   输出：变换矩阵 C、标准型 D、惯性指数（正/负/零）
   浏览器：<script src="core/quadform.js"> → window.QuadForm
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QuadForm = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const EPS = 1e-9;
  const TOL = 1e-10;

  function identity(n) {
    return Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  }

  function transpose(M) {
    return M[0].map((_, j) => M.map(row => row[j]));
  }

  function mul(A, B) {
    const n = A.length, m = B[0].length, k = B.length;
    const out = Array.from({ length: n }, () => new Array(m).fill(0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < m; j++) {
        let s = 0;
        for (let t = 0; t < k; t++) s += A[i][t] * B[t][j];
        out[i][j] = s;
      }
    }
    return out;
  }

  function isSymmetric(A, tol) {
    const eps = tol || 1e-9;
    const n = A.length;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < i; j++) {
        if (Math.abs(A[i][j] - A[j][i]) > eps) return false;
      }
    }
    return true;
  }

  function fmt(v) {
    if (!Number.isFinite(v)) return String(v);
    if (Object.is(v, -0)) return '0';
    if (Math.abs(v) < 1e-12) return '0';

    /* 简单分数优先，避免步骤里出现 0.666667 这种 */
    for (let q = 1; q <= 64; q++) {
      const p = v * q;
      if (Math.abs(p - Math.round(p)) < 1e-9) {
        const pi = Math.round(p);
        if (q === 1) return String(pi);
        return `${pi}/${q}`;
      }
    }

    return String(Math.round(v * 1e6) / 1e6);
  }

  /* ---------------- 拉格朗日配方法 ---------------- */

  /**
   * @returns {{C:number[][], D:number[][], lambda:number[], steps:string[]}}
   *          x = C y，Cᵀ A C = D
   */
  const LET = 'xyzwvutsrqp';

  /**
   * 拉格朗日配方法（每次换元都把全部变量换成新一组名字：x → y → z → …）
   * @returns {{C:number[][], D:number[][], lambda:number[], steps:string[],
   *            views:Array, detail:Array}}
   *          x = C y，Cᵀ A C = D
   */
  function lagrangeForm(input) {
    const n = input.length;
    let A = input.map(r => r.slice());
    let C = identity(n);
    const steps = [];

    const labels = Array.from({ length: n }, (_, i) => `x${i + 1}`);
    const views = [{ note: '原二次型', vars: labels.slice(), A: A.map(r => r.slice()) }];
    const detail = [];

    let round = 0;
    const nextLetter = () => LET[Math.min(++round, LET.length - 1)];
    const vname = (letter, i) => `${letter}${i + 1}`;

    let guard = 0;

    const applyT = (T) => {
      A = mul(mul(transpose(T), A), T);
      C = mul(C, T);
    };

    const snapshot = (note) => {
      views.push({ note, vars: labels.slice(), A: A.map(r => r.slice()) });
    };

    /** 生成“其余变量照抄”的换元说明 */
    const trivial = (oldVars, letter, skip) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        if (skip.indexOf(i) >= 0) continue;
        if (oldVars[i] === vname(letter, i)) continue;
        out.push(`${oldVars[i]} = ${vname(letter, i)}`);
      }
      return out;
    };

    let k = 0;
    while (k < n && guard++ < 2000) {
      /* 情况 1：对角元非 0 → 配方 */
      if (Math.abs(A[k][k]) > TOL) {
        const a = A[k][k];
        const oldVars = labels.slice();
        const T = identity(n);
        const stepObj = {
          kind: 'square', k, a,
          coefs: [],
          beforeA: A.map(r => r.slice()),
          beforeVars: oldVars
        };

        for (let j = k + 1; j < n; j++) {
          if (Math.abs(A[k][j]) > TOL) {
            const f = A[k][j] / a;
            T[k][j] = -f;
            stepObj.coefs.push({ j, c: f });
          }
        }

        /* 没有交叉项：本来就是平方项，不算一次换元 */
        if (stepObj.coefs.length === 0) {
          const note = `${oldVars[k]} 已经是平方项`;
          stepObj.kind = 'diag';
          stepObj.note = note;
          stepObj.afterA = A.map(r => r.slice());
          stepObj.afterVars = oldVars.slice();
          detail.push(stepObj);
          steps.push(note);
          snapshot(note);
          k++;
          continue;
        }

        const letter = nextLetter();
        stepObj.letter = letter;

        applyT(T);
        for (let i = 0; i < n; i++) labels[i] = vname(letter, i);

        /* 换元式：x_k = L_k − (…)，其余变量照抄 */
        const lhs = oldVars[k];
        const terms = [];
        stepObj.coefs.forEach(({ j, c }) => {
          const s = c > 0 ? '−' : '+';
          terms.push(`${s} ${fmt(Math.abs(c))}·${vname(letter, j)}`);
        });

        const inner = `${vname(letter, k)}${terms.length ? ' ' + terms.join(' ') : ''}`;
        const note = `令 ${lhs} = ${inner}（其余变量照抄）`;

        stepObj.note = note;
        stepObj.afterA = A.map(r => r.slice());
        stepObj.afterVars = labels.slice();
        detail.push(stepObj);
        steps.push(note);
        snapshot(note);
        k++;
        continue;
      }

      /* 情况 2：对角为 0，找同一行的非零交叉项 */
      let j = -1;
      for (let t = k + 1; t < n; t++) {
        if (Math.abs(A[k][t]) > TOL) { j = t; break; }
      }
      if (j < 0) {
        const note = `${labels[k]} 不再出现（系数 0）`;
        detail.push({
          kind: 'none', k,
          beforeA: A.map(r => r.slice()),
          beforeVars: labels.slice(),
          note,
          afterA: A.map(r => r.slice()),
          afterVars: labels.slice()
        });
        steps.push(note);
        snapshot(note);
        k++;
        continue;
      }

      /* 情况 2a：后面有非零对角元 → 交换变量 */
      let i = -1;
      for (let t = k + 1; t < n; t++) {
        if (Math.abs(A[t][t]) > TOL) { i = t; break; }
      }
      if (i >= 0) {
        const letter = nextLetter();
        const oldVars = labels.slice();
        const stepObj = {
          kind: 'swap', k, i, letter,
          beforeA: A.map(r => r.slice()),
          beforeVars: oldVars
        };
        const T = identity(n);
        T[k][k] = 0; T[i][i] = 0;
        T[k][i] = 1; T[i][k] = 1;
        applyT(T);
        for (let idx = 0; idx < n; idx++) labels[idx] = vname(letter, idx);

        const parts = [`${oldVars[k]} = ${vname(letter, i)}`, `${oldVars[i]} = ${vname(letter, k)}`]
          .concat(trivial(oldVars, letter, [k, i]));
        const note = `交换 ${oldVars[k]} 与 ${oldVars[i]}，让平方项出现（${parts.join('，')}）`;

        stepObj.note = note;
        stepObj.afterA = A.map(r => r.slice());
        stepObj.afterVars = labels.slice();
        detail.push(stepObj);
        steps.push(note);
        snapshot(note);
        continue;
      }

      /* 情况 2b：对角全是 0 → 成对换元（平方差） */
      const letter = nextLetter();
      const oldVars = labels.slice();
      const stepObj = {
        kind: 'pair', k, j, letter,
        beforeA: A.map(r => r.slice()),
        beforeVars: oldVars
      };
      const T = identity(n);
      T[k][k] = 1; T[k][j] = 1;
      T[j][k] = 1; T[j][j] = -1;
      applyT(T);
      for (let idx = 0; idx < n; idx++) labels[idx] = vname(letter, idx);

      const parts = [
        `${oldVars[k]} = ${vname(letter, k)} + ${vname(letter, j)}`,
        `${oldVars[j]} = ${vname(letter, k)} − ${vname(letter, j)}`
      ].concat(trivial(oldVars, letter, [k, j]));
      const note = `令 ${parts.join('，')}`;

      stepObj.note = note;
      stepObj.afterA = A.map(r => r.slice());
      stepObj.afterVars = labels.slice();
      detail.push(stepObj);
      steps.push(note);
      snapshot(note);
      continue;
    }

    const lambda = A.map((row, idx) => row[idx]);
    const D = lambda.map((v, i) => lambda.map((_, j) => (i === j ? v : 0)));
    return { C, D, lambda, steps, views, detail };
  }
  /* ---------------- 惯性指数 / 规范形 ---------------- */

  function inertia(lambda) {
    let p = 0, q = 0, r = 0;
    lambda.forEach(v => {
      if (v > EPS) p++;
      else if (v < -EPS) q++;
      else r++;
    });
    return { p, q, r, rank: p + q };
  }

  /** 实规范形：系数化为 1 / −1 / 0（列做伸缩，并按 正→零→负 排序） */
  function realCanonical(C, lambda) {
    const n = C.length;
    const Cc = C.map(r => r.slice());
    const d = [];
    for (let j = 0; j < n; j++) {
      const v = lambda[j];
      if (v > EPS) {
        const s = 1 / Math.sqrt(v);
        for (let i = 0; i < n; i++) Cc[i][j] *= s;
        d.push(1);
      } else if (v < -EPS) {
        const s = 1 / Math.sqrt(-v);
        for (let i = 0; i < n; i++) Cc[i][j] *= s;
        d.push(-1);
      } else {
        d.push(0);
      }
    }

    /* 按 1 → 0 → −1 重排，和课本“先正后负”的规范形一致 */
    const order = d.map((v, i) => i).sort((a, b) => d[b] - d[a]);
    const C2 = Cc.map(row => order.map(j => row[j]));
    const d2 = order.map(j => d[j]);
    const D = d2.map((v, i) => d2.map((_, j) => (i === j ? v : 0)));

    return { C: C2, D, diag: d2 };
  }

  /** 复规范形：系数化为 1 / 0（负特征值对应列乘 i，同样按正→零→负排序） */
  function complexCanonical(C, lambda) {
    const n = C.length;
    const Cc = C.map(r => r.map(v => ({ re: v, im: 0 })));
    const d = [];
    for (let j = 0; j < n; j++) {
      const v = lambda[j];
      if (v > EPS) {
        const s = 1 / Math.sqrt(v);
        for (let i = 0; i < n; i++) Cc[i][j].re *= s;
        d.push(1);
      } else if (v < -EPS) {
        const s = 1 / Math.sqrt(-v);
        for (let i = 0; i < n; i++) {
          const re = Cc[i][j].re;
          Cc[i][j] = { re: 0, im: re * s };
        }
        d.push(1);
      } else {
        d.push(0);
      }
    }

    /* 列顺序与实规范形一致：按原特征值的 正→零→负 排 */
    const rank = lambda.map(v => (v > EPS ? 2 : (v < -EPS ? 0 : 1)));
    const order = rank.map((r, i) => i).sort((a, b) => (rank[b] - rank[a]) || (a - b));
    const C2 = Cc.map(row => order.map(j => row[j]));
    const d2 = order.map(j => d[j]);
    const D = d2.map((v, i) => d2.map((_, j) => (i === j ? v : 0)));

    return { C: C2, D, diag: d2 };
  }

  /* ---------------- 行列变换法（合同变换） ---------------- */

  function inverse(M) {
    const n = M.length;
    const A = M.map(r => r.slice());
    const I = identity(n);
    for (let k = 0; k < n; k++) {
      let p = k;
      for (let i = k + 1; i < n; i++) if (Math.abs(A[i][k]) > Math.abs(A[p][k])) p = i;
      if (Math.abs(A[p][k]) < 1e-12) return null;
      if (p !== k) { const t = A[p]; A[p] = A[k]; A[k] = t; const u = I[p]; I[p] = I[k]; I[k] = u; }
      const piv = A[k][k];
      for (let j = 0; j < n; j++) { A[k][j] /= piv; I[k][j] /= piv; }
      for (let i = 0; i < n; i++) {
        if (i === k) continue;
        const f = A[i][k];
        if (f === 0) continue;
        for (let j = 0; j < n; j++) { A[i][j] -= f * A[k][j]; I[i][j] -= f * I[k][j]; }
      }
    }
    return I;
  }

  /**
   * 行列变换法：[A | E] 对 A 做配对行/列运算，E 只跟着做行运算
   * @returns {{C:number[][], D:number[][], steps:string[]}}  Cᵀ A C = D
   */
  function congruenceForm(input) {
    const n = input.length;
    const A = input.map(r => r.slice());
    let P = identity(n);          /* D = P A Pᵀ，所以 C = Pᵀ */
    const steps = [];
    const ops = [];               /* 供动画使用 */
    const matricesA = [A.map(r => r.slice())];
    const matricesE = [identity(n)];

    const snapshot = () => {
      matricesA.push(A.map(r => r.slice()));
      matricesE.push(P.map(r => r.slice()));
    };

    const addRow = (target, srcRow, f) => {
      for (let j = 0; j < n; j++) A[target][j] += f * A[srcRow][j];
      for (let j = 0; j < n; j++) P[target][j] += f * P[srcRow][j];
    };
    const addCol = (target, srcCol, f) => {
      for (let i = 0; i < n; i++) A[i][target] += f * A[i][srcCol];
    };
    const swapRC = (i, j, note) => {
      const t1 = A[i]; A[i] = A[j]; A[j] = t1;
      for (let k = 0; k < n; k++) { const t = A[k][i]; A[k][i] = A[k][j]; A[k][j] = t; }
      const t2 = P[i]; P[i] = P[j]; P[j] = t2;
      ops.push({ kind: 'swap', a: i, b: j });
      snapshot();
      if (note) steps.push(note);
    };

    for (let k = 0; k < n; k++) {
      if (Math.abs(A[k][k]) < 1e-12) {
        let picked = -1;
        for (let i = k + 1; i < n; i++) if (Math.abs(A[i][i]) > 1e-12) { picked = i; break; }

        if (picked >= 0) {
          swapRC(k, picked, `第 ${k + 1} 行与第 ${picked + 1} 行交换（对应列同步交换）`);
        } else {
          let found = -1;
          for (let j = k + 1; j < n; j++) if (Math.abs(A[k][j]) > 1e-12) { found = j; break; }
          if (found < 0) continue;

          addRow(k, found, 1);
          addCol(k, found, 1);
          ops.push({ kind: 'add', target: k, src: found, factor: 1 });
          snapshot();
          steps.push(`第 ${k + 1} 行加上第 ${found + 1} 行（对应列同步）`);
        }
      }

      const pivot = A[k][k];
      if (Math.abs(pivot) < 1e-12) continue;

      for (let i = k + 1; i < n; i++) {
        const f = A[i][k] / pivot;
        if (Math.abs(f) < 1e-12) continue;
        addRow(i, k, -f);
        addCol(i, k, -f);
        ops.push({ kind: 'add', target: i, src: k, factor: -f });
        snapshot();
        steps.push(`第 ${i + 1} 行减去 ${fmt(f)} 倍第 ${k + 1} 行（对应列同步）`);
      }
    }

    /* D = P A Pᵀ ⇒ A = P⁻¹ D P⁻ᵀ = (Pᵀ)ᵀ D (Pᵀ)，所以变换矩阵取 Pᵀ */
    const C = transpose(P);
    const D = A.map((row, i) => row.map((v, j) => (i === j ? v : 0)));
    return { C, D, steps, ops, matricesA, matricesE };
  }

  /* ---------------- 验证 ---------------- */

  /** 验证 Cᵀ A C ≈ D */
  function verify(A, C, D, tol) {
    const eps = tol || 1e-6;
    const P = mul(mul(transpose(C), A), C);
    let maxDiff = 0;
    for (let i = 0; i < P.length; i++) {
      for (let j = 0; j < P.length; j++) {
        const d = Math.abs(P[i][j] - D[i][j]);
        if (d > maxDiff) maxDiff = d;
      }
    }
    return { ok: maxDiff <= eps, result: P, maxDiff, eps };
  }

  return {
    isSymmetric,
    lagrangeForm,
    inertia,
    realCanonical,
    complexCanonical,
    congruenceForm,
    verify,
    mul,
    transpose,
    identity,
    inverse,
    EPS
  };
});
