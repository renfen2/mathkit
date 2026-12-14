/* =========================================================
   anim-mul.js —— 乘法动画
   ========================================================= */
(function () {
  'use strict';

  const K = window.AnimKit;

/* ---------------- 乘法舞台 ---------------- */

  function buildMulStage(A, B, R, labelA, labelB) {
    const stage = K.$('#animStage');
    stage.innerHTML = '';

    const wrap = document.createElement('div');
    wrap.className = 'anim-mul';

    const expr = document.createElement('div');
    expr.className = 'anim-expr';

    const operands = document.createElement('div');
    operands.className = 'anim-operands';
    const blockA = document.createElement('div');
    blockA.className = 'anim-op-block';
    blockA.innerHTML = '<div class="anim-op-label">' + (labelA || 'A') + '</div>';
    const hostA = document.createElement('div');
    blockA.appendChild(hostA);
    const times = document.createElement('div');
    times.className = 'anim-op-times';
    times.textContent = '×';
    const blockB = document.createElement('div');
    blockB.className = 'anim-op-block';
    blockB.innerHTML = '<div class="anim-op-label">' + (labelB || 'B') + '</div>';
    const hostB = document.createElement('div');
    blockB.appendChild(hostB);
    operands.appendChild(blockA);
    operands.appendChild(times);
    operands.appendChild(blockB);

    const resultWrap = document.createElement('div');
    resultWrap.className = 'anim-result';
    const blockR = document.createElement('div');
    blockR.className = 'anim-op-block';
    blockR.innerHTML = '<div class="anim-op-label">结果</div>';
    const hostR = document.createElement('div');
    blockR.appendChild(hostR);
    resultWrap.appendChild(blockR);

    wrap.appendChild(expr);
    wrap.appendChild(operands);
    wrap.appendChild(resultWrap);
    stage.appendChild(wrap);

    K.renderMatrix(hostA, A);
    K.renderMatrix(hostB, B);
    K.renderMatrix(hostR, R, { blank: true });

    return { wrap, expr, hostA, hostB, hostR, resultWrap };
  }

  async function animateCell(i, j, my) {
    if (!K.alive(my)) return;
    const { A, B, R } = K.cur();
    const p = A[0].length;
    const dom = K.cur().dom;
    const toks = K.buildExpr(dom.expr, p);

    K.setStatus(`计算第 ${i + 1} 行 × 第 ${j + 1} 列`);
    for (let k = 0; k < p; k++) {
      K.cellOf(dom.hostA, i, k).classList.add('hl');
      K.cellOf(dom.hostB, k, j).classList.add('hl');
    }
    await K.anim.wait(320);
    if (!K.alive(my)) return;

    let sum = 0;
    for (let k = 0; k < p; k++) {
      if (!K.alive(my)) return;

      await K.flyGhost(K.cellOf(dom.hostA, i, k), toks.a[k], K.fmtTerm(A[i][k]), my);
      if (!K.alive(my)) return;
      toks.a[k].textContent = K.fmtTerm(A[i][k]);
      K.showTok(toks.a[k]);
      await K.anim.wait(200);

      K.showTok(toks.times[k]);
      await K.anim.wait(180);

      await K.flyGhost(K.cellOf(dom.hostB, k, j), toks.b[k], K.fmtTerm(B[k][j]), my);
      if (!K.alive(my)) return;
      toks.b[k].textContent = K.fmtTerm(B[k][j]);
      K.showTok(toks.b[k]);
      await K.anim.wait(200);

      if (k < p - 1) { K.showTok(toks.plus[k]); await K.anim.wait(180); }
      sum += A[i][k] * B[k][j];
    }

    K.showTok(toks.eq);
    K.showTok(toks.res);
    toks.res.textContent = K.fmtVal(sum);
    await K.anim.wait(320);
    if (!K.alive(my)) return;

    /* 结果飞进格子 */
    const target = K.cellOf(dom.hostR, i, j);
    target.classList.remove('blank');
    target.textContent = K.fmtVal(sum);
    if (!K.S.instant && !K.anim.skipped) {
      const sr = toks.res.getBoundingClientRect();
      const tr = target.getBoundingClientRect();
      const g = document.createElement('div');
      g.className = 'anim-ghost';
      g.textContent = K.fmtVal(sum);
      g.style.background = 'var(--ok)';
      Object.assign(g.style, {
        left: sr.left + 'px', top: sr.top + 'px',
        width: sr.width + 'px', height: sr.height + 'px'
      });
      document.body.appendChild(g);
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      g.style.transition = `transform ${460 / K.S.speed}ms cubic-bezier(.2,.75,.2,1)`;
      g.style.transform = `translate(${(tr.left + tr.width / 2) - (sr.left + sr.width / 2)}px, ${(tr.top + tr.height / 2) - (sr.top + sr.height / 2)}px) scale(${tr.height / sr.height})`;
      await K.anim.wait(460);
      g.remove();
    }
    target.classList.add('filled', 'pop');
    setTimeout(() => target.classList.remove('pop'), 220);
    await K.anim.wait(260);
    if (!K.alive(my)) return;

    dom.expr.innerHTML = '';
    for (let k = 0; k < p; k++) {
      K.cellOf(dom.hostA, i, k).classList.remove('hl');
      K.cellOf(dom.hostB, k, j).classList.remove('hl');
    }
    await K.anim.wait(200);
  }

  async function finishMul(my) {
    if (!K.alive(my)) return;
    const dom = K.cur().dom;
    K.setStatus('全部算完 —— 其余渐隐，结果放大展示');
    dom.wrap.classList.add('done');
    const r = dom.resultWrap.getBoundingClientRect();
    const s = K.$('#animStage').getBoundingClientRect();
    const dx = (s.left + s.width / 2) - (r.left + r.width / 2);
    const dy = (s.top + s.height / 2) - (r.top + r.height / 2);
    dom.resultWrap.style.transition = K.S.instant ? 'none' : 'transform .8s cubic-bezier(.2,.8,.2,1)';
    dom.resultWrap.style.transform = `translate(${dx}px, ${dy}px) scale(1.35)`;
    await K.anim.wait(800);
  }

  function makeMulUnits(A, B) {
    const units = [];
    for (let i = 0; i < A.length; i++) {
      for (let j = 0; j < B[0].length; j++) {
        units.push(((a, b) => (my) => animateCell(a, b, my))(i, j));
      }
    }
    units.push(finishMul);
    return units;
  }

  
  function playMul(payload) {
    const { A, B, R, labelA, labelB } = payload;
    K.setCurrent({ kind: 'mul', A, B, R, dom: null, units: null });
    K.cur().build = () => buildMulStage(A, B, R, labelA, labelB);
    K.cur().units = makeMulUnits(A, B);
    K.open(payload.title || 'A × B 乘法');
    K.setSwitchButton(null);
    K.resetStage();
    K.beginPlay();
  }


  K.register('mul', playMul);
})();
