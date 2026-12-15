/* =========================================================
   anim-core.js —— 动画引擎（播放控制 + 公共工具 + 注册表）
   ---------------------------------------------------------
   各动画文件通过 window.AnimKit.register(name, playFn) 注册，
   对外仍然是 window.Anim.playXxx(...)。
   ========================================================= */
(function () {
  'use strict';

  const M = window.MatrixCore;
  const $ = (s, r) => (r || document).querySelector(s);

  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const fmtVal = (v) => {
    if (Number.isInteger(v)) return String(v);
    if (window.Exact && window.Exact.rationalize) {
      const sign = v < 0 ? '-' : '';
      const r = window.Exact.rationalize(Math.abs(v), 10000, 1e-9);
      if (r && r.q !== 1) return sign + r.p + '/' + r.q;
      if (r) return sign + r.p;
    }
    return String(Number(v.toFixed(4)));
  };
  const fmtCellHtml = (v) => {
    if (Number.isInteger(v)) return String(v);
    if (window.Exact && window.Exact.rationalize) {
      const sign = v < 0 ? '−' : '';
      const r = window.Exact.rationalize(Math.abs(v), 10000, 1e-9);
      if (r && r.q !== 1 && window.Format && window.Format.fracHtml) {
        return sign + window.Format.fracHtml(String(r.p), String(r.q));
      }
      if (r) return sign + String(r.p);
    }
    return String(Number(v.toFixed(4)));
  };
  const fmtTerm = (v) => v < 0 ? `(${fmtVal(v)})` : fmtVal(v);

  /* ---------------- 状态 ---------------- */

  const S = {
    speed: 1,
    mode: 'auto',
    running: false,
    waiting: false,
    instant: false,
    idx: 0,
    token: 0,
    onClose: null
  };

  let current = null;   // { A, B, R, units, firstRun }
  let stepResolver = null;

  const anim = {
    paused: false,
    skipped: false,
    reset() { this.paused = false; this.skipped = false; },
    async wait(ms) {
      if (S.instant || this.skipped) return;
      let left = ms / S.speed;
      while (left > 0) {
        if (S.instant || this.skipped) return;
        if (this.paused) { await sleep(50); continue; }
        const chunk = Math.min(left, 50);
        await sleep(chunk);
        left -= chunk;
      }
    }
  };

  const alive = (my) => my === S.token;

  /* ---------------- 工具 ---------------- */

  function setStatus(t) { $('#animStatus').textContent = t || ''; }

  function waitStep() {
    return new Promise((res) => {
      stepResolver = () => { stepResolver = null; res(); };
      S.waiting = true;
      updateButtons();
    });
  }
  function releaseStep() {
    if (stepResolver) { const r = stepResolver; stepResolver = null; r(); }
  }

  function updateButtons() {
    const play = $('#animPlay'), pause = $('#animPause'), prev = $('#animPrev'),
      next = $('#animNext'), skip = $('#animSkip'), replay = $('#animReplay');
    if (!play) return;
    play.disabled = S.running && !anim.paused && !S.waiting;
    pause.disabled = !S.running;
    prev.disabled = !current || S.idx === 0;
    next.disabled = !S.waiting;
    skip.disabled = !current || !S.running;
    replay.disabled = !current || S.idx === 0;
    pause.textContent = anim.paused ? '▶ 继续' : '⏸ 暂停';
  }

  /* ---------------- 渲染 ---------------- */

  function renderMatrix(host, data, opts) {
    opts = opts || {};
    host.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'anim-matrix';
    el.style.gridTemplateColumns = `repeat(${data[0].length}, auto)`;
    data.forEach((row, i) => row.forEach((v, j) => {
      const c = document.createElement('div');
      c.className = 'anim-cell' + (opts.blank ? ' blank' : '');
      c.dataset.i = i; c.dataset.j = j;
      c.innerHTML = opts.blank ? '' : fmtCellHtml(v);
      el.appendChild(c);
    }));
    host.appendChild(el);
    return el;
  }
  const cellOf = (host, i, j) => host.querySelector(`.anim-cell[data-i="${i}"][data-j="${j}"]`);

  async function flyGhost(fromEl, toEl, text, my) {
    if (!alive(my) || S.instant || anim.skipped) return;
    const f = fromEl.getBoundingClientRect();
    const t = toEl.getBoundingClientRect();
    const g = document.createElement('div');
    g.className = 'anim-ghost';
    g.textContent = text;
    Object.assign(g.style, {
      left: f.left + 'px', top: f.top + 'px',
      width: f.width + 'px', height: f.height + 'px'
    });
    document.body.appendChild(g);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const dx = (t.left + t.width / 2) - (f.left + f.width / 2);
    const dy = (t.top + t.height / 2) - (f.top + f.height / 2);
    g.style.transition = `transform ${460 / S.speed}ms cubic-bezier(.2,.75,.2,1), opacity .2s`;
    g.style.transform = `translate(${dx}px, ${dy}px) scale(${t.height / f.height})`;
    await anim.wait(460);
    g.remove();
  }

  /* 固定网格表达式：一次性建好，只切可见性（零重排） */
  function buildExpr(host, p) {
    host.innerHTML = '';
    const toks = { a: [], b: [], times: [], plus: [], eq: null, res: null };
    const mk = (cls, text) => {
      const el = document.createElement('div');
      el.className = 'tk' + (cls ? ' ' + cls : '');
      el.textContent = text || '';
      host.appendChild(el);
      return el;
    };
    for (let k = 0; k < p; k++) {
      if (k > 0) toks.plus.push(mk('op', '+'));
      toks.a.push(mk('', ''));
      toks.times.push(mk('op', '×'));
      toks.b.push(mk('', ''));
    }
    toks.eq = mk('op', '=');
    toks.res = mk('result', '');
    return toks;
  }
  const showTok = (el) => el && el.classList.add('show');

  
  function resetStage() {
    if (!current) return;
    current.dom = current.build ? current.build() : null;
  }

  async function playFrom(startIdx) {
    if (hintResolver) return;   // 引导没选完，先不播
    const my = ++S.token;
    anim.reset();
    S.instant = false;
    S.running = true;
    updateButtons();
    setStatus(current.kind === 'mul' ? '准备开始' : '');
    for (let i = startIdx; i < current.units.length; i++) {
      if (!alive(my)) return;
      await current.units[i](my);
      if (!alive(my)) return;
      S.idx = i + 1;
      if (S.mode === 'step' && i + 1 < current.units.length) {
        setStatus('点「下一步」继续');
        await waitStep();
        if (!alive(my)) return;
      }
    }
    S.running = false;
    updateButtons();
    setStatus('演示结束');
  }

  async function gotoIndex(k) {
    const my = ++S.token;
    anim.reset();
    releaseStep();
    S.instant = true;
    S.idx = 0;
    S.running = false;
    resetStage();
    for (let i = 0; i < k; i++) {
      if (!alive(my)) return;
      await current.units[i](my);
      S.idx = i + 1;
    }
    S.instant = false;
    updateButtons();
    setStatus(k >= current.units.length ? '已跳到结果' : '');
  }

  /* =========================================================
     通用小工具
     ========================================================= */

  function hueGrid(rows, cols) {
    const total = rows * cols;
    const h = [];
    for (let i = 0; i < rows; i++) {
      h.push([]);
      for (let j = 0; j < cols; j++) h[i].push(Math.round((i * cols + j) * (360 / total)));
    }
    return h;
  }
  function paintHues(host, hues) {
    host.querySelectorAll('.anim-cell').forEach((c) => {
      const i = Number(c.dataset.i), j = Number(c.dataset.j);
      const h = hues[i] && hues[i][j];
      if (h === undefined) return;
      c.style.background = `hsl(${h} 42% 25%)`;
      c.style.borderColor = `hsl(${h} 55% 45%)`;
      c.style.color = `hsl(${h} 80% 88%)`;
      c.style.borderStyle = 'solid';
    });
  }
  function updateMatrixCells(host, data) {
    data.forEach((row, i) => row.forEach((v, j) => {
      const c = cellOf(host, i, j);
      if (!c) return;
      const nv = fmtCellHtml(v);
      if (c.innerHTML !== nv) {
        c.innerHTML = nv;
        c.classList.add('hl');
        setTimeout(() => c.classList.remove('hl'), 320);
      }
    }));
  }
  function markRow(host, i, cls) {
    host.querySelectorAll(`.anim-cell[data-i="${i}"]`).forEach(c => c.classList.add(cls));
  }
  function clearRowMarks(host) {
    host.querySelectorAll('.anim-cell').forEach(c => c.classList.remove('hl', 'hl2', 'src'));
  }

  function flowArrow(text) {
    const el = document.createElement('div');
    el.className = 'anim-flow-arrow hidden';
    el.innerHTML = `<div class="anim-flow-text">${text}</div><div class="anim-flow-line"></div>`;
    return el;
  }
  function cardBlock(label, host) {
    const d = document.createElement('div');
    d.className = 'anim-card-block';
    const cap = document.createElement('div');
    cap.className = 'anim-op-label';
    cap.innerHTML = label;
    d.appendChild(cap);
    d.appendChild(host);
    return d;
  }

  
  /* ---------------- 对外接口 ---------------- */

  function open(title) {
    $('#animTitle').textContent = title || '运算动画';
    $('#animOverlay').hidden = false;
    $('#animStage').innerHTML = '';
    setStatus('');
    updateButtons();
  }

  /* 转置的「幻影 / 翻纸」切换按钮 */
  function setSwitchButton(label, handler) {
    const b = $('#animSwitchMode');
    if (!b) return;
    if (!label) { b.hidden = true; b.onclick = null; return; }
    b.hidden = false;
    b.textContent = label;
    b.onclick = handler;
  }

  /* 首次使用的引导卡片：选择节奏前**不开始播放** */
  const HINT_KEY = 'mc.animHintShown';
  let hintResolver = null;

  function maybeShowHint() {
    try { if (window.Data && window.Data.local.get(HINT_KEY)) return null; } catch (e) { /* 忽略 */ }
    if ($('#animStage .anim-hint-card')) return null;

    const card = document.createElement('div');
    card.className = 'anim-hint-card';
    card.innerHTML = `
      <div class="anim-hint-title">第一次看运算动画？</div>
      <div class="anim-hint-text">
        两种节奏：<b>自动连播</b> 一口气放完；<b>单步</b> 每算完一格停住，等你点「下一步」。
      </div>
      <div class="anim-hint-demo">
        <div class="demo-item">
          <span>自动连播</span>
          <div class="demo-track auto"><i></i><i></i><i></i></div>
        </div>
        <div class="demo-item">
          <span>单步（每格停）</span>
          <div class="demo-track step"><i></i><i></i><i></i></div>
        </div>
      </div>
      <div class="anim-hint-text">选好之后动画才开始播放，随时可以调速度、跳结果或关掉动画。</div>
      <div class="anim-hint-actions">
        <button class="btn" data-hint="auto">自动连播</button>
        <button class="btn" data-hint="step">单步（每格停）</button>
      </div>`;
    $('#animStage').appendChild(card);

    return new Promise((resolve) => {
      hintResolver = (choice) => {
        hintResolver = null;
        if (window.Data) window.Data.local.set(HINT_KEY, true);
        card.remove();
        resolve(choice);
      };
      card.addEventListener('click', (e) => {
        const b = e.target.closest('[data-hint]');
        if (!b || !hintResolver) return;
        S.mode = b.dataset.hint;
        const sel = $('#animMode');
        if (sel) sel.value = S.mode;
        hintResolver('chosen');
      });
    });
  }

  /** 统一入口：有引导就先等用户选，选完再播 */
  function beginPlay() {
    const pending = maybeShowHint();
    if (pending) {
      updateButtons();
      setStatus('选好节奏后开始播放');
      pending.then((choice) => {
        if (choice === 'cancel') return;
        if ($('#animOverlay').hidden || !current) return;
        S.idx = 0;
        updateButtons();
        playFrom(0);
      });
      return;
    }
    S.idx = 0;
    updateButtons();
    playFrom(0);
  }

  function close() {
    if (hintResolver) hintResolver('cancel');
    const hook = S.onClose;
    S.onClose = null;
    if (typeof hook === 'function') { try { hook(); } catch (e) { /* 忽略 */ } }
    S.token++;
    releaseStep();
    S.running = false;
    S.waiting = false;
    $('#animOverlay').hidden = true;
    current = null;
    updateButtons();
  }


  /* ---------------- 事件 ---------------- */

  function init() {
    const overlay = $('#animOverlay');
    if (!overlay) return;

    $('#animClose').addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !overlay.hidden) close();
    });

    $('#animPlay').addEventListener('click', () => {
      if (S.waiting) { releaseStep(); return; }
      if (anim.paused) { anim.paused = false; updateButtons(); return; }
      if (S.running) return;
      if (!current) return;
      if (S.idx >= current.units.length) { gotoIndex(0).then(() => playFrom(0)); return; }
      playFrom(S.idx);
    });
    $('#animPause').addEventListener('click', () => {
      if (S.waiting) { releaseStep(); return; }
      anim.paused = !anim.paused;
      setStatus(anim.paused ? '已暂停，点「继续」恢复' : '继续播放');
      updateButtons();
    });
    $('#animPrev').addEventListener('click', () => { if (current) { S.waiting = false; gotoIndex(Math.max(0, S.idx - 1)); } });
    $('#animNext').addEventListener('click', () => {
      if (S.waiting) { releaseStep(); return; }
      if (current && !S.running) playFrom(S.idx);
    });
    $('#animSkip').addEventListener('click', () => {
      if (!current) return;
      anim.skipped = true;
      anim.paused = false;
      releaseStep();
      gotoIndex(current.units.length);
    });
    $('#animReplay').addEventListener('click', () => {
      if (!current) return;
      gotoIndex(0).then(() => playFrom(0));
    });

    $('#animSpeed').addEventListener('change', (e) => {
      const v = Math.min(5, Math.max(0.1, Number(e.target.value) || 1));
      S.speed = Math.round(v * 10) / 10;
      e.target.value = S.speed;
    });
    $('#animMode').addEventListener('change', (e) => { S.mode = e.target.value; });

    updateButtons();
  }


  /* ---------------- 注册表与对外接口 ---------------- */
  const K = {
    M, $, fmtVal, fmtTerm,
    S,
    cur: () => current,
    setCurrent: (c) => { current = c; },
    anim, alive, setStatus, updateButtons,
    renderMatrix, cellOf, flyGhost, buildExpr, showTok,
    hueGrid, paintHues, updateMatrixCells, markRow, clearRowMarks,
    flowArrow, cardBlock,
    resetStage, playFrom, gotoIndex,
    open, close, setSwitchButton, beginPlay,
    drawRankArrow: null, drawColArrow: null, markCol: null, clearAllMarks: null,
    players: {},
    register(name, fn) { this.players[name] = fn; },
    run(name, payload) { const f = this.players[name]; if (f) f(payload); },
    init,
    getSpeed: () => S.speed,
    setSpeed: (v) => { const n = Math.min(5, Math.max(0.1, Math.round(Number(v) * 10) / 10)); S.speed = n; const el = $('#animSpeed'); if (el) el.value = n; }
  };

  window.AnimKit = K;
  window.Anim = {
    init: () => K.init(),
    open: (t) => K.open(t),
    close: () => K.close(),
    playMul: (p) => K.run('mul', p),
    playTranspose: (p) => K.run('transpose', p),
    playRank: (p) => K.run('rank', p),
    playRref: (p) => K.run('rref', p),
    playCongruence: (p) => K.run('congruence', p),
    playLagrange: (p) => K.run('lagrange', p),
    playDet: (p) => K.run('det', p),
    playInverse: (p) => K.run('inverse', p),
    getSpeed: () => K.getSpeed(),
    setSpeed: (v) => K.setSpeed(v)
  };
})();
