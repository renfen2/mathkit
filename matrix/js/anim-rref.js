/* =========================================================
   anim-rref.js —— 行最简形（高斯-约当消元）动画
   ========================================================= */
(function () {
  'use strict';

  const K = window.AnimKit;
  const MARKER = '<defs><marker id="rankAh" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#4f8cff"/></marker></defs>';

  function buildRrefStage(A) {
    const stage = K.$('#animStage');
    stage.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'anim-rank anim-rref';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'anim-rank-arrows');
    svg.innerHTML = MARKER;
    const host = document.createElement('div');
    const result = document.createElement('div');
    result.className = 'anim-rank-result';
    wrap.appendChild(svg);
    wrap.appendChild(host);
    wrap.appendChild(result);
    stage.appendChild(wrap);
    K.renderMatrix(host, A);
    return { host, svg, result };
  }

  function useMarker(svg) {
    svg.innerHTML = MARKER;
  }

  async function animateRrefStep(idx, my) {
    const st = K.cur().rref;
    const step = st.steps[idx];
    const next = st.matrices[idx + 1];
    const dom = K.cur().dom;
    useMarker(dom.svg);

    if (step.type === 'swap') {
      K.setStatus('交换 R' + (step.a + 1) + ' ↔ R' + (step.b + 1));
      K.drawRankArrow(dom, step.a, step.b, '⇄', true);
      K.markRow(dom.host, step.a, 'hl');
      K.markRow(dom.host, step.b, 'hl');
    } else if (step.type === 'scale') {
      K.setStatus('R' + (step.row + 1) + ' ← R' + (step.row + 1) + ' × ' + K.fmtVal(step.k));
      K.markRow(dom.host, step.row, 'hl');
    } else {
      const kText = step.k < 0 ? '×(' + K.fmtVal(step.k) + ')' : '×' + K.fmtVal(step.k);
      K.setStatus('R' + (step.to + 1) + ' ← R' + (step.to + 1) + ' + (' + K.fmtVal(step.k) + ')·R' + (step.from + 1));
      K.drawRankArrow(dom, step.from, step.to, kText, false);
      K.markRow(dom.host, step.from, 'hl2');
      K.markRow(dom.host, step.to, 'hl');
    }

    await K.anim.wait(620);
    if (!K.alive(my)) return;
    K.updateMatrixCells(dom.host, next);
    await K.anim.wait(520);
    if (!K.alive(my)) return;
    K.clearRowMarks(dom.host);
    useMarker(dom.svg);
  }

  async function finishRref(my) {
    if (!K.alive(my)) return;
    const dom = K.cur().dom;
    const r = K.cur().rref;
    r.pivots.forEach((p) => {
      const cell = K.cellOf(dom.host, p.row, p.col);
      if (cell) cell.classList.add('filled');
    });
    K.setStatus('');
    if (dom.result) {
      dom.result.innerHTML = '非零行数 = <b>' + r.rank + '</b> &nbsp;→&nbsp; 行最简形';
    }
    await K.anim.wait(350);
  }

  function playRref(payload) {
    const A = payload.A;
    const label = payload.label || 'A';
    const rref = K.M.rrefSteps(A);
    K.setCurrent({ kind: 'rref', A, rref, dom: null, units: null });
    K.cur().build = () => buildRrefStage(A);
    const units = [];
    for (let i = 0; i < rref.steps.length; i++) {
      units.push(((k) => (my) => animateRrefStep(k, my))(i));
    }
    units.push(finishRref);
    K.cur().units = units;
    K.open(label + ' · 高斯消元 → 行最简形');
    K.setSwitchButton(null);
    K.resetStage();
    K.beginPlay();
  }

  K.register('rref', playRref);
})();
