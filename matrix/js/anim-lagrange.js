/* =========================================================
   anim-lagrange.js —— 二次型配方法动画
   ========================================================= */
(function () {
  'use strict';

  const K = window.AnimKit;

/* =========================================================
     二次型 · 拉格朗日配方法（课本步骤：括项 → 凑平方 → 减免 → 化简）
     ========================================================= */
  function lagVar(name) { return window.Format ? window.Format.varHtml(name) : name; }
  function lagNum(v) { return window.Format ? window.Format.htmlNumber(v) : K.fmtVal(v); }
  function lagPoly(A, vars) { return window.Format ? window.Format.polyHtml(A, vars) : ''; }

  /** 用精确写法（竖直分数）渲染矩阵 */
  function renderExactMatrix(host, data) {
    const F = window.Format;
    host.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'anim-matrix';
    el.style.gridTemplateColumns = `repeat(${data[0].length}, auto)`;
    data.forEach((row, i) => row.forEach((v, j) => {
      const c = document.createElement('div');
      c.className = 'anim-cell';
      c.dataset.i = i;
      c.dataset.j = j;
      c.innerHTML = F ? F.htmlNumber(v) : K.fmtVal(v);
      el.appendChild(c);
    }));
    host.appendChild(el);
  }

  function lagTerm(neg, body) { return { neg: !!neg, body }; }

  function lagJoin(terms) {
    if (!terms.length) return '0';
    const list = terms.map((t) => {
      let neg = t.neg;
      let body = t.body;
      if (!neg && /^−/.test(body)) {
        neg = true;
        body = body.replace(/^−\s*/, '');
      }
      return { neg, body };
    });
    let out = '';
    list.forEach((t, i) => {
      if (i === 0) out += (t.neg ? '−' : '') + t.body;
      else out += ` ${t.neg ? '−' : '+'} ${t.body}`;
    });
    return out;
  }

  /** 把已完成/当前主元所在的行列清零，只保留剩下的部分 */
  function lagRest(A, pivot, doneIdx) {
    return A.map((row, i) => row.map((v, j) =>
      (doneIdx.has(i) || doneIdx.has(j) || i === pivot || j === pivot) ? 0 : v));
  }

  function lagHasValue(A) {
    return A.some(r => r.some(v => Math.abs(v) > 1e-9));
  }

  function lagPlain(v) { return window.Exact ? window.Exact.formatExact(v) : K.fmtVal(v); }

  /** 已完成平方项 → 当前字母下的项（每次换元字母变了，这些也要跟着变） */
  function lagDoneTerms() {
    const lg = K.cur().lg;
    return lg.done.map((d) => lagTerm(d.neg, `${lagCoefText(d.a)}${lagVar(lg.letter + (d.idx + 1))}²`));
  }

  function lagCoefText(a) {
    const abs = Math.abs(a);
    return Math.abs(abs - 1) < 1e-9 ? '' : lagNum(abs);
  }

  /** 含 x_k 的项：a·x_k² + Σ 2a_kj·x_k·x_j */
  function lagGroupTerms(A, vars, k) {
    const out = [];
    const a = A[k][k];
    if (Math.abs(a) > 1e-9) {
      const abs = Math.abs(a);
      out.push(lagTerm(a < 0, (Math.abs(abs - 1) < 1e-9 ? '' : lagNum(abs)) + `${lagVar(vars[k])}²`));
    }
    for (let j = 0; j < vars.length; j++) {
      if (j === k) continue;
      const c = 2 * A[k][j];
      if (Math.abs(c) < 1e-9) continue;
      const abs = Math.abs(c);
      out.push(lagTerm(c < 0, (Math.abs(abs - 1) < 1e-9 ? '' : lagNum(abs)) + `${lagVar(vars[k])}·${lagVar(vars[j])}`));
    }
    return out;
  }

  function lagInner(vars, k, coefs) {
    let s = lagVar(vars[k]);
    coefs.forEach(({ j, c }) => {
      const sign = c < 0 ? '−' : '+';
      const abs = Math.abs(c);
      const cs = Math.abs(abs - 1) < 1e-9 ? '' : lagNum(abs);
      s += ` ${sign} ${cs}${lagVar(vars[j])}`;
    });
    return s;
  }

  function buildLagrangeStage(A) {
    const stage = K.$('#animStage');
    stage.innerHTML = '';

    const wrap = document.createElement('div');
    wrap.className = 'anim-lag';

    /* 左侧：当前这步在做什么换元 */
    const side = document.createElement('div');
    side.className = 'anim-lag-side';
    side.innerHTML = '<div class="side-title">当前操作</div><div class="side-body">原二次型</div>';

    /* 右侧：式子 / 矩阵 / 方程组 */
    const main = document.createElement('div');
    main.className = 'anim-lag-main';

    const title = document.createElement('div');
    title.className = 'anim-lag-title';
    title.textContent = '当前二次型（按步骤化简）';

    const expr = document.createElement('div');
    expr.className = 'anim-lag-expr';

    const host = document.createElement('div');
    host.className = 'anim-lag-matrix';

    const caption = document.createElement('div');
    caption.className = 'anim-lag-caption';

    const system = document.createElement('div');
    system.className = 'anim-lag-system';

    const final = document.createElement('div');
    final.className = 'anim-lag-final';
    final.hidden = true;

    main.appendChild(title);
    main.appendChild(expr);
    main.appendChild(host);
    main.appendChild(caption);
    main.appendChild(system);
    main.appendChild(final);

    wrap.appendChild(side);
    wrap.appendChild(main);
    stage.appendChild(wrap);

    renderExactMatrix(host, A);

    const lg = K.cur().lg;
    lg.done = [];       /* 已配好的平方项（结构：{neg, a, idx}） */
    lg.doneIdx = new Set();   /* 已处理的变量下标 */
    lg.letter = 'x';    /* 当前变量字母 */
    lg.phase = 0;
    expr.innerHTML = 'f = ' + lagPoly(A, lg.detail[0] ? lg.detail[0].beforeVars : lg.views[0].vars);
    return { host, expr, title, caption, system, side, final };
  }

  function lagNoteHtml(text) {
    return String(text || '').replace(/([xyzwvutsrqp])(\d+)/g, '$1<sub>$2</sub>');
  }

  function lagSide(html) {
    const dom = K.cur().dom;
    if (!dom || !dom.side) return;
    const body = dom.side.querySelector('.side-body');
    if (body) body.innerHTML = html;
  }

  function lagEquationHtml(extra) {
    const lg = K.cur().lg;
    const terms = lagDoneTerms();
    if (extra) terms.push(extra);
    return 'f = ' + lagJoin(terms);
  }

  async function lagSetExpr(html, my) {
    const dom = K.cur().dom;
    dom.expr.classList.add('fade');
    await K.anim.wait(150);
    if (!K.alive(my)) return false;
    dom.expr.innerHTML = html;
    dom.expr.classList.remove('fade');
    return true;
  }

  /** 每个 detail 步骤 → 动画单元 */
  function makeLagrangeUnits() {
    const lg = K.cur().lg;
    const units = [];
    const done = () => lg.doneIdx;

    const squareCoefText = (a) => lagCoefText(a);

    const innerPlainText = (vars, k, coefs) => {
      let s = vars[k];
      coefs.forEach(({ j, c }) => {
        const sign = c < 0 ? '−' : '+';
        const abs = Math.abs(c);
        const cs = Math.abs(abs - 1) < 1e-9 ? '' : lagPlain(abs);
        s += ` ${sign} ${cs}${vars[j]}`;
      });
      return s;
    };

    lg.detail.forEach((st) => {
      if (st.kind === 'diag') {
        units.push(async () => {
          lg.done.push({ neg: st.a < 0, a: st.a, idx: st.k });
          done().add(st.k);
        });
        return;
      }

      if (st.kind === 'square') {
        /* 第 1 步：把含 x_k 的项括起来 */
        units.push(async (my) => {
          const restBefore = lagRest(st.beforeA, st.k, done());
          const groupTerms = lagGroupTerms(st.beforeA, st.beforeVars, st.k);
          const terms = lagDoneTerms();
          terms.push(lagTerm(false, '<span class="lag-group">[' + lagJoin(groupTerms) + ']</span>'));
          if (lagHasValue(restBefore)) terms.push(lagTerm(false, lagPoly(restBefore, st.beforeVars)));

          K.setStatus(`找出平方项，把含 ${st.beforeVars[st.k]} 的项括起来`);
          lagSide(`找出平方项：把含 <b>${lagNoteHtml(st.beforeVars[st.k])}</b> 的项括起来`);
          await lagSetExpr('f = ' + lagJoin(terms), my);
          await K.anim.wait(650);
        });

        /* 第 2 步：凑成完全平方，括号外减掉多出来的项 */
        units.push(async (my) => {
          const restBefore = lagRest(st.beforeA, st.k, done());
          const inner = lagInner(st.beforeVars, st.k, st.coefs);
          const coefText = squareCoefText(st.a);

          const minusInner = st.coefs.map(({ j, c }) => {
            const abs = Math.abs(c);
            const s = Math.abs(abs - 1) < 1e-9 ? '' : lagNum(abs);
            return (c < 0 ? '− ' : '+ ') + s + lagVar(st.beforeVars[j]);
          }).join(' ').replace(/^\+\s/, '');

          const terms = lagDoneTerms();
          terms.push(lagTerm(st.a < 0, `${coefText}(${inner})²`));
          terms.push(lagTerm(true, `${coefText}(${minusInner})²`));
          if (lagHasValue(restBefore)) terms.push(lagTerm(false, lagPoly(restBefore, st.beforeVars)));

          K.setStatus(`凑成 ${coefText === '' ? '' : coefText}(${innerPlainText(st.beforeVars, st.k, st.coefs)})²，把多出来的项在括号外减掉`);
          lagSide('凑成完全平方，括号外减掉多出来的项');
          await lagSetExpr('f = ' + lagJoin(terms), my);
          await K.anim.wait(750);
        });

        /* 第 3 步：合并外部式子，化到最简 */
        units.push(async (my) => {
          const restAfter = lagRest(st.afterA, st.k, done());
          /* 换元后这一项就是新变量，名字统一成当前字母 */
          if (st.letter) lg.letter = st.letter;
          lg.done.push({ neg: st.a < 0, a: st.a, idx: st.k });
          done().add(st.k);

          const terms = lagDoneTerms();
          if (lagHasValue(restAfter)) terms.push(lagTerm(false, lagPoly(restAfter, st.afterVars)));

          K.setStatus('合并同类项，化简外部式子');
          lagSide(`换元：${lagNoteHtml(st.note)}`);
          await lagSetExpr('f = ' + lagJoin(terms), my);
          renderExactMatrix(K.cur().dom.host, restAfter);
          await K.anim.wait(650);
        });

      } else {
        units.push(async (my) => {
          if (st.letter) lg.letter = st.letter;
          const rest = lagRest(st.afterA, -1, done());
          K.setStatus(st.note || '');
          lagSide(lagNoteHtml(st.note));
          const terms = lagDoneTerms();
          if (lagHasValue(rest)) terms.push(lagTerm(false, lagPoly(rest, st.afterVars)));
          await lagSetExpr('f = ' + lagJoin(terms), my);
          renderExactMatrix(K.cur().dom.host, rest);
          await K.anim.wait(650);
        });
      }
    });

    /* 最后：隐藏提示面板，左边方程组、右边矩阵 */
    units.push(async (my) => {
      const C = lg.C;
      const dom = K.cur().dom;
      const letter = lg.letter;
      const n = C.length;

      const finalTerms = lagDoneTerms();
      K.setStatus('全部变成平方项：左边换元方程组，右边变换矩阵 C');
      await lagSetExpr('f = ' + lagJoin(finalTerms), my);
      await K.anim.wait(500);
      if (!K.alive(my)) return;

      /* 换元方程组，变量按列对齐 */
      let sys = `<div class="sys-brace" style="font-size:${n * 40}px">{</div><div class="sys-grid" style="grid-template-columns: max-content repeat(${n}, minmax(64px, max-content));">`;
      for (let i = 0; i < n; i++) {
        sys += `<div class="sys-lhs">x${i + 1} =</div>`;
        let first = true;
        for (let j = 0; j < n; j++) {
          const v = C[i][j];
          const abs = Math.abs(v);
          if (abs < 1e-9) {
            sys += '<div class="sys-term"></div>';
            continue;
          }
          const coef = Math.abs(abs - 1) < 1e-9 ? '' : lagNum(abs);
          const body = `${coef}${lagVar(letter + (j + 1))}`;
          const sign = v < 0 ? '− ' : (first ? '' : '+ ');
          sys += `<div class="sys-term">${sign}${body}</div>`;
          first = false;
        }
      }
      sys += '</div>';

      /* 隐藏提示面板与旧区域 */
      if (dom.side) dom.side.style.display = 'none';
      ['title', 'expr', 'host', 'caption', 'system'].forEach((k) => {
        if (dom[k]) dom[k].style.display = 'none';
      });

      if (dom.final) {
        dom.final.hidden = false;
        dom.final.innerHTML =
          `<div class="final-col final-col--eq">` +
            `<div class="final-formula">f = ${lagJoin(finalTerms)}</div>` +
            `<div class="anim-lag-system">${sys}</div>` +
          `</div>` +
          `<div class="final-col final-col--matrix">` +
            `<div class="final-matrix"></div>` +
            `<div class="final-caption">变换矩阵 <b>C</b>（满足 x = C·y，且 CᵀAC = D）</div>` +
          `</div>`;
        renderExactMatrix(dom.final.querySelector('.final-matrix'), C);
      }

      await K.anim.wait(1200);
    });
    return units;
  }

  function playLagrange(payload) {
    const { A, detail, views, D, C } = payload;
    if (!detail || !detail.length) {
      K.setStatus('这个二次型不需要配方');
      return;
    }
    const lgState = { detail, views, D, C, doneUnits: 0 };
    K.setCurrent({ kind: 'lagrange', A, lg: lgState, dom: null, units: null });
    K.cur().build = () => { lgState.doneUnits = 0; return buildLagrangeStage(A); };

    /* 包装每个单元，记录已完成进度 */
    K.cur().units = makeLagrangeUnits().map((fn) => async (my) => {
      await fn(my);
      lgState.doneUnits += 1;
    });

    /* 关闭播放器时，把“看到第几步”告诉调用方 */
    K.S.onClose = () => {
      let acc = 0;
      let stepsDone = 0;
      for (let i = 0; i < detail.length; i++) {
        acc += detail[i].kind === 'square' ? 3 : 1;
        if (lgState.doneUnits >= acc) stepsDone = i + 1;
        else break;
      }
      if (typeof payload.onClose === 'function') {
        payload.onClose({ steps: stepsDone, total: detail.length });
      }
    };
    K.open('二次型 · 配方法');
    K.setSwitchButton(null);
    K.resetStage();
    K.beginPlay();
  }

  
  K.register('lagrange', playLagrange);
})();
