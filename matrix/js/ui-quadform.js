/* =========================================================
   ui-quadform.js —— 界面层：二次型面板
   ---------------------------------------------------------
   负责把 core/quadform.js 算出的结果渲染成网页内容，
   以及处理按钮（实/复规范形、验算、各种动画）。
   计算全部在 core/quadform.js，这里不写算法。
   ========================================================= */
(function (root) {
  'use strict';

  let dep = null;          /* 依赖：$ / toast / showError / clearResult / readMatrix / state */
  const F = () => root.Format || {};

  let qfState = null;

  function qfMatrixHtml(m, formatter) {
    const rows = m.length;
    const cols = m[0].length;
    let html = `<div class="qf-matrix" style="grid-template-columns:repeat(${cols},auto)">`;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const v = m[i][j];
        const cls = ['qf-cell'];
        if (i === j) cls.push('diag');
        if (typeof v === 'number' && v < -1e-9) cls.push('neg');
        html += `<div class="${cls.join(' ')}">${formatter(v)}</div>`;
      }
    }
    return html + '</div>';
  }


  function clearQfPanel() {
    const body = document.getElementById('qfBody');
    if (body) body.innerHTML = '<div class="placeholder">选一种方法：输出变换矩阵 C、标准型 D、惯性指数，并可验算 CᵀAC</div>';
    qfState = null;
  }

  function qfRun(method) {
    if (!window.QuadForm) return;
    dep.clearResult();
    if (window.Ethics) window.Ethics.bump('二次型');
    let A;
    try { A = dep.readMatrix('A'); } catch (e) { dep.showError(e.message); return; }

    if (!window.QuadForm.isSymmetric(A)) {
      dep.toast('A 不是对称矩阵：二次型必须用对称矩阵');
      return;
    }

    const res = method === 'lagrange'
      ? window.QuadForm.lagrangeForm(A)
      : window.QuadForm.congruenceForm(A);

    const lambda = res.D.map((row, i) => row[i]);
    qfState = {
      method, A,
      C: res.C,
      D: res.D,
      lambda,
      steps: res.steps || [],
      views: res.views || null,
      detail: res.detail || null,
      ops: res.ops || null,
      matricesA: res.matricesA || null,
      matricesE: res.matricesE || null,
      canonical: null,
      verify: null,
      limit: null
    };

    /* 配方法：直接播动画，关掉播放器后再显示文字过程（只显示看过的部分） */
    if (method === 'lagrange' && window.Anim && dep.state.settings.animations && qfState.detail) {
      const body = dep.$('#qfBody');
      if (body) body.innerHTML = '<div class="placeholder">动画播放中…关掉播放窗口后会显示文字过程</div>';
      qfState.limit = 0;
      window.Anim.playLagrange({
        A,
        detail: qfState.detail,
        views: qfState.views,
        D: res.D,
        C: res.C,
        onClose: (p) => {
          qfState.limit = (p.steps >= p.total) ? null : p.steps;
          qfRender();
        }
      });
      return;
    }

    qfState.limit = null;
    qfRender();
  }

  /** 对称矩阵 → 二次型多项式（界面层实现） */
  function qfPoly(A, vars) { return F().polyHtml(A, vars); }

    function qfRender() {
    const body = dep.$('#qfBody');
    if (!body || !qfState) return;
    const { method, A, C, D, lambda, steps } = qfState;
    const QF = window.QuadForm;
    const inertia = QF.inertia(lambda);
    const methodName = method === 'lagrange' ? '拉格朗日配方法（换元法）' : '行列变换法 [A|E]';

    const limited = typeof qfState.limit === 'number';
    let html = '';
    html += `<div class="qf-formula">方法：<b>${methodName}</b>　令 <b>x = C·y</b>，则 <b>CᵀAC = D</b>，D 为对角矩阵（标准型）</div>`;

    /* 原二次型写成方程 */
    const xn = Array.from({ length: A.length }, (_, i) => `x${i + 1}`);
    html += `<div class="qf-formula">原二次型：f(${xn.map(s => F().mathText(s)).join(', ')}) = <b>${qfPoly(A, xn)}</b></div>`;

    /* 配方法：逐步写出换元后方程（可跳过，直接看结果） */
    if (method === 'lagrange' && qfState.views && qfState.views.length) {
      if (!qfState.skipped) {
        html += `<div class="qf-block"><div class="qf-block-title">配方过程（每一步换元后的二次型）</div><div class="qf-views">`;
        qfState.views.slice(1, limited ? qfState.limit + 1 : undefined).forEach((v) => {
          html += `<div class="qf-view">
            <div class="qf-view-note">${F().mathText(v.note)}</div>
            <div class="qf-poly">f = <b>${qfPoly(v.A, v.vars)}</b></div>
          </div>`;
        });
        html += `</div></div>`;
        if (!limited) {
          html += `<div class="qf-actions-row"><button class="btn" data-qf-act="skip">跳过过程，直接看结果 ▸</button></div>`;
        }
      } else {
        html += `<div class="qf-actions-row"><button class="btn" data-qf-act="unskip">展开配方过程 ▾</button></div>`;
      }
    }

    if (limited) {
      html += `<div class="qf-formula">动画只播放到第 ${qfState.limit} / ${qfState.views.length - 1} 步。点上面的方法按钮可重新播放，看完整过程。</div>`;
    } else {
    html += `<div class="qf-inline">
      <div class="qf-block"><div class="qf-block-title">变换矩阵 C</div>${qfMatrixHtml(C, F().htmlNumber)}</div>
      <div class="qf-block"><div class="qf-block-title">标准型 D = diag(${lambda.map(v => F().htmlNumber(v)).join(', ')})</div>${qfMatrixHtml(D, F().htmlNumber)}</div>
    </div>`;

    html += `<div class="qf-inertia">惯性指数：正 <b>${inertia.p}</b>，负 <b>${inertia.q}</b>，零 <b>${inertia.r}</b>；秩 <b>${inertia.rank}</b></div>`;

    if (steps.length && method !== 'lagrange') {
      html += `<div class="qf-block"><div class="qf-block-title">行列变换步骤</div>
        <ol class="qf-steps">${steps.map(s => `<li>${s}</li>`).join('')}</ol></div>`;
    }

    html += `<div class="qf-actions-row">
      <button class="btn" data-qf-act="real">实规范形（±1 / 0）</button>
      <button class="btn" data-qf-act="complex">复规范形（1 / 0）</button>
      <button class="btn primary" data-qf-act="verify">验算 CᵀAC</button>
      <button class="btn" data-qf-act="anim1">乘法动画：Cᵀ×A</button>
      <button class="btn" data-qf-act="anim2">乘法动画：(CᵀA)×C</button>
      ${method === 'congruence' && qfState.ops && qfState.ops.length
        ? '<button class="btn" data-qf-act="animcong">行列变换动画（箭头版）</button>'
        : ''}
      ${method === 'lagrange' && qfState.views && qfState.views.length > 1
        ? '<button class="btn" data-qf-act="animlag">配方动画（一步一步）</button>'
        : ''}
    </div>`;

    if (qfState.canonical) {
      const c = qfState.canonical;
      const isReal = c.kind === 'real';
      html += `<div class="qf-formula">${isReal
        ? '实规范形：把系数化成 ±1 / 0（等价标准形）'
        : '复规范形：把系数化成 1 / 0（负特征值的那一列乘 i）'}</div>`;
      html += `<div class="qf-formula">注意：不同方法、不同配方顺序得到的 C 不相同，但都满足 CᵀAC = I（复域）或 diag(1,1,−1,−1)（实域）。</div>`;
      html += `<div class="qf-inline">
        <div class="qf-block"><div class="qf-block-title">${isReal ? 'C（实系数）' : 'C（复系数）'}</div>${qfMatrixHtml(c.C, isReal ? F().htmlNumber : F().complexHtml)}</div>
        <div class="qf-block"><div class="qf-block-title">D</div>${qfMatrixHtml(c.D, F().htmlNumber)}</div>
      </div>`;
    }

    if (qfState.verify) {
      const v = qfState.verify;
      html += `<div class="qf-formula ${v.ok ? 'qf-ok' : 'qf-bad'}">验算：CᵀAC ${v.ok ? '= D ✔' : '≠ D ✘'}（最大误差 ${v.maxDiff.toExponential(2)}）</div>`;
      html += `<div class="qf-block"><div class="qf-block-title">CᵀAC 算出来是</div>${qfMatrixHtml(v.result, F().htmlNumber)}</div>`;
    }

    }

    body.innerHTML = html;
    body.querySelectorAll('[data-qf-act]').forEach((b) => {
      b.addEventListener('click', () => qfAction(b.dataset.qfAct));
    });
  }

  function qfAction(action) {
    if (!qfState || !window.QuadForm) return;
    const QF = window.QuadForm;
    const { A, C, D, lambda } = qfState;

    if (action === 'real') {
      qfState.canonical = Object.assign({ kind: 'real' }, QF.realCanonical(C, lambda));
      qfRender();
      return;
    }
    if (action === 'skip') {
      qfState.skipped = true;
      qfRender();
      return;
    }
    if (action === 'unskip') {
      qfState.skipped = false;
      qfRender();
      return;
    }
    if (action === 'complex') {
      qfState.canonical = Object.assign({ kind: 'complex' }, QF.complexCanonical(C, lambda));
      qfRender();
      return;
    }
    if (action === 'verify') {
      qfState.verify = QF.verify(A, C, D);
      qfRender();
      return;
    }
    if (action === 'anim1' || action === 'anim2') {
      if (!window.Anim || !dep.state.settings.animations) { dep.toast('动画已关闭，可在顶部打开'); return; }
      const Ct = QF.transpose(C);
      const first = QF.mul(Ct, A);
      if (action === 'anim1') {
        window.Anim.playMul({ A: Ct, B: A, R: first, title: '验证第一步：Cᵀ × A' });
      } else {
        window.Anim.playMul({ A: first, B: C, R: QF.mul(first, C), title: '验证第二步：(CᵀA) × C' });
      }
      return;
    }

    if (action === 'animlag') {
      if (!window.Anim || !dep.state.settings.animations) { dep.toast('动画已关闭，可在顶部打开'); return; }
      if (!qfState.views || qfState.views.length < 2) { dep.toast('这个二次型不需要配方'); return; }
      window.Anim.playLagrange({ A, detail: qfState.detail, views: qfState.views, D, C });
      return;
    }

    if (action === 'animcong') {
      if (!window.Anim || !dep.state.settings.animations) { dep.toast('动画已关闭，可在顶部打开'); return; }
      if (!qfState.ops || !qfState.ops.length) { dep.toast('这个矩阵不需要行列变换'); return; }
      window.Anim.playCongruence({
        A,
        ops: qfState.ops,
        D,
        matricesA: qfState.matricesA,
        matricesE: qfState.matricesE
      });
      return;
    }
  }


  /* ---------------- 对外接口 ---------------- */
  root.QuadFormUI = {
    init(deps) { dep = deps; },
    run(method) { qfRun(method); },
    clear() { clearQfPanel(); },
    action(act) { qfAction(act); }
  };
})(typeof self !== 'undefined' ? self : this);
