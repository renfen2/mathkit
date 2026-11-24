/* =========================================================
   anim-det.js —— 行列式动画（展开 / 消元）
   ========================================================= */
(function () {
  'use strict';

  const K = window.AnimKit;

/* =========================================================
     行列式
     ========================================================= */
  function buildDetStage(A) {
    const stage = K.$('#animStage');
    stage.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'anim-det';

    const left = document.createElement('div');
    left.className = 'anim-det-left';
    const host = document.createElement('div');
    left.appendChild(K.cardBlock('矩阵 A（高亮展开所在的行）', host));
    const expr = document.createElement('div');
    expr.className = 'anim-det-expr';
    left.appendChild(expr);

    const strip = document.createElement('div');
    strip.className = 'anim-minors';

    wrap.appendChild(left);
    wrap.appendChild(strip);
    stage.appendChild(wrap);

    K.renderMatrix(host, A);
    for (let j = 0; j < A[0].length; j++) K.markRow(host, 0, 'hl');
    return { host, expr, strip };
  }

  function appendDetTerm(dom, j, A, dv) {
    if (j > 0) {
      const op = document.createElement('span');
      op.className = 'anim-det-op';
      op.textContent = j % 2 ? '−' : '+';
      dom.expr.appendChild(op);
    }
    const term = document.createElement('span');
    term.className = 'anim-det-term';
    term.textContent = `${K.fmtTerm(A[0][j])} × ${K.fmtTerm(dv)}`;
    dom.expr.appendChild(term);
  }

  function appendMinorCard(dom, A, j) {
    const card = document.createElement('div');
    card.className = 'anim-minor';
    const cap = document.createElement('div');
    cap.className = 'anim-op-label';
    cap.innerHTML = `M₁${j + 1}（去掉第 1 行、第 ${j + 1} 列）`;
    const host = document.createElement('div');
    K.renderMatrix(host, K.M.minor(A, 0, j));
    card.appendChild(cap);
    card.appendChild(host);
    dom.strip.appendChild(card);
    dom.strip.scrollLeft = dom.strip.scrollWidth;
  }

  function makeDetExpandUnits(A) {
    const n = A[0].length;
    const units = [];
    for (let j = 0; j < n; j++) {
      units.push(async () => {
        const dom = K.cur().dom;
        const sub = K.M.minor(A, 0, j);
        const dv = K.M.det(sub);
        K.setStatus(`第 ${j + 1} 项：${K.fmtTerm(A[0][j])} × ${K.fmtTerm(dv)}`);
        appendDetTerm(dom, j, A, dv);
        appendMinorCard(dom, A, j);
        await K.anim.wait(700);
      });
    }
    units.push(async () => {
      const dom = K.cur().dom;
      const total = K.M.det(A);
      const eq = document.createElement('span');
      eq.className = 'anim-det-op';
      eq.textContent = '=';
      dom.expr.appendChild(eq);
      const res = document.createElement('span');
      res.className = 'anim-det-result';
      res.textContent = K.fmtVal(total);
      dom.expr.appendChild(res);
      K.setStatus(`|A| = ${K.fmtVal(total)}`);
      await K.anim.wait(400);
    });
    return units;
  }

  function makeDetElimUnits(A) {
    const ech = K.M.echelonSteps(A);
    const units = [];
    for (let i = 0; i < ech.steps.length; i++) {
      units.push(async () => {
        const step = ech.steps[i];
        const dom = K.cur().dom;
        K.setStatus(step.type === 'swap'
          ? `交换 R${step.a + 1} ↔ R${step.b + 1}`
          : `R${step.to + 1} ← R${step.to + 1} + ${K.fmtVal(step.k)}·R${step.from + 1}`);
        await K.anim.wait(400);
        K.updateMatrixCells(dom.host, ech.matrices[i + 1]);
        await K.anim.wait(400);
      });
    }
    units.push(async () => {
      const dom = K.cur().dom;
      const total = K.M.det(A);
      const res = document.createElement('div');
      res.className = 'anim-det-result big';
      res.textContent = `|A| = ${K.fmtVal(total)}`;
      dom.expr.appendChild(res);
      K.setStatus(`|A| = ${K.fmtVal(total)}`);
      await K.anim.wait(400);
    });
    return units;
  }

  function playDet(payload) {
    const { A } = payload;
    if (A.length !== A[0].length) return;
    const expand = A.length <= 3;
    K.setCurrent({ kind: 'det', A, dom: null, units: null });
    K.cur().build = () => buildDetStage(A);
    K.cur().units = expand ? makeDetExpandUnits(A) : makeDetElimUnits(A);
    K.open(expand ? '行列式 · 按行展开' : '行列式 · 消元法');
    K.setSwitchButton(null);
    K.resetStage();
    K.beginPlay();
  }

  
  K.register('det', playDet);
})();
