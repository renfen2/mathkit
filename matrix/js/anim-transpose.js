/* =========================================================
   anim-transpose.js —— 转置动画（翻纸 / 幻影）
   ========================================================= */
(function () {
  'use strict';

  const K = window.AnimKit;

/* =========================================================
     转置
     ========================================================= */
  function buildTransposeStage(A, mode) {
    const stage = K.$('#animStage');
    stage.innerHTML = '';
    const dom = { mode };

    if (mode === 'flip') {
      const scene = document.createElement('div');
      scene.className = 'anim-flip-scene';
      const paper = document.createElement('div');
      paper.className = 'anim-paper';
      const inner = document.createElement('div');
      inner.className = 'anim-paper-inner';
      paper.appendChild(inner);
      scene.appendChild(paper);
      stage.appendChild(scene);
      paper.style.transformOrigin = '0 0';
      inner.style.transformOrigin = '0 0';
      K.renderMatrix(inner, A);
      K.paintHues(inner, K.hueGrid(A.length, A[0].length));
      dom.paper = paper;
      dom.inner = inner;
      return dom;
    }

    const row = document.createElement('div');
    row.className = 'anim-trans-row';
    const left = document.createElement('div');
    left.className = 'anim-side';
    const leftHost = document.createElement('div');
    left.appendChild(K.cardBlock('原矩阵 A', leftHost));
    const arrow = document.createElement('div');
    arrow.className = 'anim-arrow';
    arrow.textContent = '→';
    const right = document.createElement('div');
    right.className = 'anim-side';
    const rightHost = document.createElement('div');
    right.appendChild(K.cardBlock('转置结果 Aᵀ', rightHost));
    row.appendChild(left);
    row.appendChild(arrow);
    row.appendChild(right);
    stage.appendChild(row);

    K.renderMatrix(leftHost, A);
    K.renderMatrix(rightHost, K.M.transpose(A), { blank: true });
    dom.leftHost = leftHost;
    dom.rightHost = rightHost;
    return dom;
  }

  async function animateTransElement(i, j, my) {
    const { A } = K.cur();
    const T = K.M.transpose(A);
    const dom = K.cur().dom;
    const src = K.cellOf(dom.leftHost, i, j);
    const dst = K.cellOf(dom.rightHost, j, i);
    src.classList.add('hl');
    K.setStatus(`幻影飞行：(${i + 1},${j + 1}) → (${j + 1},${i + 1})`);
    await K.flyGhost(src, dst, K.fmtVal(A[i][j]), my);
    if (!K.alive(my)) return;
    src.classList.remove('hl');
    dst.classList.remove('blank');
    dst.textContent = K.fmtVal(T[j][i]);
    dst.classList.add('filled', 'pop');
    setTimeout(() => dst.classList.remove('pop'), 200);
    await K.anim.wait(160);
  }

  async function finishTranspose(my) {
    if (!K.alive(my)) return;
    const dom = K.cur().dom;
    if (dom.leftHost) dom.leftHost.style.opacity = '0.3';
    K.setStatus('转置完成：Aᵀ');
    await K.anim.wait(300);
  }

  function makeTransposeUnits(A) {
    const units = [];
    for (let i = 0; i < A.length; i++) {
      for (let j = 0; j < A[0].length; j++) {
        units.push(((a, b) => (my) => animateTransElement(a, b, my))(i, j));
      }
    }
    units.push(finishTranspose);
    return units;
  }

  function runFlip(my) {
    return new Promise((resolve) => {
      const { A } = K.cur();
      const dom = K.cur().dom;
      const paper = dom.paper;
      const inner = dom.inner;
      const dur = 1400 / K.S.speed;
      const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      const hues = K.hueGrid(A.length, A[0].length);
      const T = K.M.transpose(A);
      const tHues = [];
      for (let i = 0; i < A[0].length; i++) {
        tHues.push([]);
        for (let j = 0; j < A.length; j++) tHues[i].push(hues[j][i]);
      }

      /* 轴心固定在左上角：方阵/非方阵都能正确映射 */
      paper.style.transformOrigin = '0 0';
      inner.style.transformOrigin = '0 0';

      let swapped = false;
      let t0 = performance.now();
      let pausedAt = 0;

      const swap = () => {
        if (swapped) return;
        swapped = true;
        K.renderMatrix(inner, T);      // 内容换成 Aᵀ；非方阵时尺寸随之改变
        K.paintHues(inner, tHues);
        inner.style.transform = 'rotate3d(1,1,0,180deg)';
      };

      K.setStatus('翻纸：在 90°（纸片不可见）时换内容');

      const frame = (now) => {
        if (!K.alive(my) || K.anim.skipped || K.S.instant) {
          swap();
          paper.style.transform = 'none';
          inner.style.transform = 'none';
          resolve();
          return;
        }
        if (K.anim.paused) { t0 = now - pausedAt; requestAnimationFrame(frame); return; }

        const t = Math.min(1, (now - t0) / dur);
        pausedAt = now - t0;
        const ang = 180 * ease(t);
        paper.style.transform = `rotate3d(1,1,0,${ang}deg)`;
        if (!swapped && ang >= 90) swap();

        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  }

  async function flipFinish(my) {
    if (!K.alive(my)) return;
    const dom = K.cur().dom;
    dom.paper.style.transform = 'none';
    dom.inner.style.transform = 'none';
    K.setStatus('翻纸完成：Aᵀ（翻纸是空间想象，看不清可切幻影版）');
    await K.anim.wait(300);
  }

  function playTranspose(payload) {
    const { A } = payload;
    const mode = payload.mode || 'flip';
    K.setCurrent({ kind: 'transpose', A, mode, dom: null, units: null });
    K.cur().build = () => buildTransposeStage(A, mode);
    K.cur().units = mode === 'flip' ? [runFlip, flipFinish] : makeTransposeUnits(A);
    K.open(mode === 'flip' ? '转置 · 翻纸版' : '转置 · 幻影版');
    K.resetStage();
    K.setSwitchButton(mode === 'flip' ? '切换幻影版' : '切换翻纸版', () => {
      playTranspose({ A: K.cur().A, mode: mode === 'flip' ? 'phantom' : 'flip' });
    });
    K.beginPlay();
  }

  
  K.register('transpose', playTranspose);
})();
