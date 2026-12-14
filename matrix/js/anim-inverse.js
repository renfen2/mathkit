/* =========================================================
   anim-inverse.js —— 求逆动画（伴随矩阵法）
   ========================================================= */
(function () {
  'use strict';

  const K = window.AnimKit;

/* =========================================================
     求逆（伴随矩阵法）
     ========================================================= */
  function cofactorMatrix(A) {
    const n = A.length;
    const C = [];
    for (let i = 0; i < n; i++) {
      C.push([]);
      for (let j = 0; j < n; j++) {
        const sign = (i + j) % 2 === 0 ? 1 : -1;
        C[i].push(sign * K.M.det(K.M.minor(A, i, j)));
      }
    }
    return C;
  }

  function buildInverseStage(A, label) {
    label = label || 'A';
    const stage = K.$('#animStage');
    stage.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'anim-inv';
    const flow = document.createElement('div');
    flow.className = 'anim-inv-flow';
    const verifyWrap = document.createElement('div');
    verifyWrap.className = 'anim-verify-wrap';
    wrap.appendChild(flow);
    wrap.appendChild(verifyWrap);
    stage.appendChild(wrap);
    return { flow, verifyWrap };
  }

  function invCard(host, label, data) {
    const h = document.createElement('div');
    K.renderMatrix(h, data);
    const block = K.cardBlock(label, h);
    block.classList.add('anim-inv-card');
    host.appendChild(block);
    return block;
  }

  function makeInverseUnits(A) {
    const detA = K.M.det(A);
    const C = cofactorMatrix(A);
    const adj = K.M.transpose(C);
    const inv = adj.map(r => r.map(v => v / detA));

    return [
      async () => {
        K.setStatus('原矩阵 A');
        invCard(K.cur().dom.flow, '原矩阵 <b>' + label + '</b>', A);
        await K.anim.wait(800);
      },
      async () => {
        K.setStatus(`行列式 |A| = ${K.fmtVal(detA)}`);
        const arrow = K.flowArrow(`|A| = ${K.fmtVal(detA)}`);
        K.cur().dom.flow.appendChild(arrow);
        await new Promise(r => requestAnimationFrame(r));
        arrow.classList.remove('hidden');
        await K.anim.wait(800);
      },
      async () => {
        K.setStatus('代数余子式矩阵 C');
        invCard(K.cur().dom.flow, '代数余子式矩阵 <b>C</b>', C);
        await K.anim.wait(800);
      },
      async () => {
        K.setStatus('转置得到伴随矩阵 A*');
        const arrow = K.flowArrow('转置 → 伴随矩阵 <b>A*</b>');
        K.cur().dom.flow.appendChild(arrow);
        await new Promise(r => requestAnimationFrame(r));
        arrow.classList.remove('hidden');
        await K.anim.wait(700);
      },
      async () => {
        K.setStatus('伴随矩阵 A*');
        invCard(K.cur().dom.flow, '伴随矩阵 <b>' + label + '*</b>', adj);
        await K.anim.wait(800);
      },
      async () => {
        K.setStatus(`每个元素除以 |A| = ${K.fmtVal(detA)}`);
        const arrow = K.flowArrow(`每个元素 ÷ ${K.fmtVal(detA)}`);
        K.cur().dom.flow.appendChild(arrow);
        await new Promise(r => requestAnimationFrame(r));
        arrow.classList.remove('hidden');
        await K.anim.wait(700);
      },
      async () => {
        K.setStatus('结果 ' + label + '⁻¹');
        invCard(K.cur().dom.flow, '结果 <b>' + label + '⁻¹ = ' + label + '* / |' + label + '|</b>', inv);
        K.cur().inv = inv;
        await K.anim.wait(600);
      },
      async () => {
        const btn = document.createElement('button');
        btn.className = 'btn anim-verify-btn';
        btn.textContent = '▶ 用完整动画验证 ' + label + '⁻¹ × ' + label + ' = I';
        const tip = document.createElement('div');
        tip.className = 'anim-op-label';
        tip.textContent = '会跳到乘法动画，把 ' + label + '⁻¹ 和 ' + label + ' 真正乘一遍';
        K.cur().dom.verifyWrap.appendChild(btn);
        K.cur().dom.verifyWrap.appendChild(tip);
        btn.addEventListener('click', () => {
          K.run('mul', {
            A: inv,
            B: A,
            R: K.M.identity(A.length),
            title: '验证：' + label + '⁻¹ × ' + label, labelA: label + '⁻¹', labelB: label
          });
        });
        K.setStatus('可以点「验证」跳到乘法动画');
        await K.anim.wait(200);
      }
    ];
  }

  function playInverse(payload) {
    const { A, label } = payload;
    const matName = label || 'A';
    if (A.length !== A[0].length) return;
    if (A.length > K.M.INVERSE_MAX) return;
    K.setCurrent({ kind: 'inverse', A, dom: null, units: null });
    K.cur().build = () => buildInverseStage(A, matName);
    K.cur().units = makeInverseUnits(A);
    K.open(matName + '⁻¹ 求逆 · 伴随矩阵法');
    K.setSwitchButton(null);
    K.resetStage();
    K.beginPlay();
  }


  K.register('inverse', playInverse);
})();
