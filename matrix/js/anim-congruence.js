/* =========================================================
   anim-congruence.js —— 二次型行列变换动画
   ========================================================= */
(function () {
  'use strict';

  const K = window.AnimKit;

/* =========================================================
     二次型 · 行列变换（[A | E]，箭头 + 乘几）
     ========================================================= */
  function buildCongruenceStage(A) {
    const stage = K.$('#animStage');
    stage.innerHTML = '';

    const wrap = document.createElement('div');
    wrap.className = 'anim-cong';

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'anim-rank-arrows');
    const marker = '<defs><marker id="rankAh" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#4f8cff"/></marker></defs>';
    svg.innerHTML = marker;

    const left = document.createElement('div');
    left.className = 'anim-cong-panel anim-cong-left';
    const leftLabel = document.createElement('div');
    leftLabel.className = 'anim-cong-label';
    leftLabel.textContent = 'A（做行变换 + 对应列变换）';
    const hostA = document.createElement('div');
    left.appendChild(leftLabel);
    left.appendChild(hostA);

    const divider = document.createElement('div');
    divider.className = 'anim-cong-div';

    const right = document.createElement('div');
    right.className = 'anim-cong-panel anim-cong-right';
    const rightLabel = document.createElement('div');
    rightLabel.className = 'anim-cong-label';
    rightLabel.textContent = 'E（只跟着做行变换）';
    const hostE = document.createElement('div');
    right.appendChild(rightLabel);
    right.appendChild(hostE);

    wrap.appendChild(svg);
    wrap.appendChild(left);
    wrap.appendChild(divider);
    wrap.appendChild(right);
    stage.appendChild(wrap);

    K.renderMatrix(hostA, A);
    K.renderMatrix(hostE, K.M.identity(A.length));

    return { host: hostA, hostE, svg, marker, wrap };
  }

  async function animateCongruenceStep(idx, my) {
    const cq = K.cur().cq;
    const op = cq.ops[idx];
    const nextA = cq.matricesA[idx + 1];
    const nextE = cq.matricesE[idx + 1];
    const dom = K.cur().dom;
    dom.svg.innerHTML = dom.marker;

    if (op.kind === 'swap') {
      K.setStatus(`交换 R${op.a + 1} ↔ R${op.b + 1}，列 C${op.a + 1} ↔ C${op.b + 1} 同步；E 只交换行`);
      K.drawRankArrow(dom, op.a, op.b, '⇅', true);
      K.drawColArrow(dom, op.a, op.b, '⇅', true);
      K.markRow(dom.host, op.a, 'hl2'); K.markRow(dom.host, op.b, 'hl');
      K.markCol(dom.host, op.a, 'hl2'); K.markCol(dom.host, op.b, 'hl');
      K.markRow(dom.hostE, op.a, 'hl2'); K.markRow(dom.hostE, op.b, 'hl');
    } else {
      const k = op.factor;
      const sign = k < 0 ? '−' : '+';
      const abs = K.fmtVal(Math.abs(k));
      const kText = `×(${sign}${abs})`;
      K.setStatus(`R${op.target + 1} ← R${op.target + 1} ${sign} ${abs}·R${op.src + 1}；第 ${op.target + 1} 列同步；E 只做行变换`);
      K.drawRankArrow(dom, op.src, op.target, kText, false);
      K.drawColArrow(dom, op.src, op.target, kText, false);
      K.markRow(dom.host, op.src, 'hl2'); K.markRow(dom.host, op.target, 'hl');
      K.markCol(dom.host, op.src, 'hl2'); K.markCol(dom.host, op.target, 'hl');
      K.markRow(dom.hostE, op.src, 'hl2'); K.markRow(dom.hostE, op.target, 'hl');
    }

    await K.anim.wait(700);
    if (!K.alive(my)) return;
    K.updateMatrixCells(dom.host, nextA);
    K.updateMatrixCells(dom.hostE, nextE);
    await K.anim.wait(450);
    if (!K.alive(my)) return;
    K.clearAllMarks(dom.host);
    K.clearAllMarks(dom.hostE);
    dom.svg.innerHTML = dom.marker;
  }

  async function finishCongruence(my) {
    if (!K.alive(my)) return;
    const dom = K.cur().dom;
    const D = K.cur().cq.D;

    D.forEach((row, i) => {
      const c = K.cellOf(dom.host, i, i);
      if (c) c.classList.add('filled');
      const e = K.cellOf(dom.hostE, i, i);
      if (e) e.classList.add('filled');
    });
    const diag = D.map((row, i) => K.fmtVal(row[i])).join(', ');
    K.setStatus(`A 已对角化：diag(${diag})；右边 E 变成了 P，且 C = Pᵀ`);
    await K.anim.wait(800);
    if (!K.alive(my)) return;

    /* 左侧隐去，右侧放大 */
    dom.wrap.classList.add('done');
    K.setStatus('右边这块转置就是变换矩阵 C，满足 CᵀAC = D');
    await K.anim.wait(900);
  }

  function playCongruence(payload) {
    const { A, ops, D, matricesA, matricesE } = payload;
    if (!ops || !ops.length) {
      K.setStatus('这个矩阵不需要行列变换');
      return;
    }
    K.setCurrent({
      kind: 'congruence',
      A,
      cq: { ops, D, matricesA, matricesE },
      dom: null,
      units: null
    });
    K.cur().build = () => buildCongruenceStage(A);
    const units = [];
    for (let i = 0; i < ops.length; i++) units.push(((k) => (my) => animateCongruenceStep(k, my))(i));
    units.push(finishCongruence);
    K.cur().units = units;
    K.open('二次型 · 行列变换');
    K.setSwitchButton(null);
    K.resetStage();
    K.beginPlay();
  }

  
  K.register('congruence', playCongruence);
})();
