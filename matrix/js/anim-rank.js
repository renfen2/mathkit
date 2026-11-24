/* =========================================================
   anim-rank.js —— 秩（阶梯化）动画
   ========================================================= */
(function () {
  'use strict';

  const K = window.AnimKit;

/* =========================================================
     秩 · 阶梯化
     ========================================================= */
  function buildRankStage(A) {
    const stage = K.$('#animStage');
    stage.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'anim-rank';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'anim-rank-arrows');
    const marker = '<defs><marker id="rankAh" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#4f8cff"/></marker></defs>';
    svg.innerHTML = marker;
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

  async function animateRankStep(idx, my) {
    const st = K.cur().ech;
    const step = st.steps[idx];
    const next = st.matrices[idx + 1];
    const dom = K.cur().dom;
    const marker = '<defs><marker id="rankAh" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#4f8cff"/></marker></defs>';
    dom.svg.innerHTML = marker;

    if (step.type === 'swap') {
      K.setStatus(`交换 R${step.a + 1} ↔ R${step.b + 1}`);
      K.drawRankArrow(dom, step.a, step.b, '⇅', true);
      K.markRow(dom.host, step.a, 'hl');
      K.markRow(dom.host, step.b, 'hl');
    } else {
      const kText = step.k < 0 ? `×(${K.fmtVal(step.k)})` : `×${K.fmtVal(step.k)}`;
      K.setStatus(`R${step.to + 1} ← R${step.to + 1} + (${K.fmtVal(step.k)})·R${step.from + 1}`);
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
    dom.svg.innerHTML = marker;
  }

  async function finishRank(my) {
    if (!K.alive(my)) return;
    const dom = K.cur().dom;
    const last = K.cur().ech.matrices[K.cur().ech.matrices.length - 1];
    let rank = 0;
    for (let i = 0; i < last.length; i++) {
      const zero = last[i].every(v => v === 0);
      if (zero) K.markRow(dom.host, i, 'src');
      else { rank++; K.markRow(dom.host, i, 'filled'); }
      await K.anim.wait(220);
    }
    K.setStatus('');
    if (dom.result) {
      dom.result.innerHTML = `非零行数 = <b>${rank}</b> &nbsp;→&nbsp; 秩 = <b>${rank}</b>`;
    }
    await K.anim.wait(300);
  }

  function playRank(payload) {
    const { A } = payload;
    const ech = K.M.echelonSteps(A);
    K.setCurrent({ kind: 'rank', A, ech, dom: null, units: null });
    K.cur().build = () => buildRankStage(A);
    const units = [];
    for (let i = 0; i < ech.steps.length; i++) {
      units.push(((k) => (my) => animateRankStep(k, my))(i));
    }
    units.push(finishRank);
    K.cur().units = units;
    K.open('秩 · 阶梯化');
    K.setSwitchButton(null);
    K.resetStage();
    K.beginPlay();
  }

  
  K.register('rank', playRank);
})();
