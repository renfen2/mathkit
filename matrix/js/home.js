/* =========================================================
   home.js —— 简版首页逻辑
   依赖：core/parser.js、core/matrix.js、core/storage.js
   ========================================================= */
(function () {
  'use strict';

  const Parser = window.CellParser;
  const M = window.MatrixCore;
  const Data = window.Data;

  const MAX_DIM = 10;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const emptyCells = (rows, cols) => Array.from({ length: rows }, () => new Array(cols).fill(''));

  const state = {
    settings: Data.settings.load(),
    slots: {
      A: { rows: 2, cols: 2, cells: emptyCells(2, 2) },
      B: { rows: 2, cols: 2, cells: emptyCells(2, 2) }
    }
  };

  /* 恢复上次的矩阵 */
  (function restore() {
    try {
      const saved = Data.simpleSlots.load();
      if (!saved) return;
      ['A', 'B'].forEach((k) => {
        const s = saved && saved[k];
        if (!s || !Array.isArray(s.cells)) return;
        const rows = Math.min(MAX_DIM, Math.max(1, s.rows | 0));
        const cols = Math.min(MAX_DIM, Math.max(1, s.cols | 0));
        state.slots[k] = {
          rows, cols,
          cells: Array.from({ length: rows }, (_, i) =>
            Array.from({ length: cols }, (_, j) => String((s.cells[i] && s.cells[i][j]) || '')))
        };
      });
    } catch (e) { /* 忽略损坏的数据 */ }
  })();

  function persist() {
    Data.simpleSlots.save(state.slots);
  }

  /* ---------------- 主题 ---------------- */
  function applyTheme(theme) {
    if (window.SharedTheme) window.SharedTheme.write(theme);
    document.documentElement.setAttribute('data-theme', theme);
    const b = $('#themeBtn');
    if (b) b.textContent = theme === 'dark' ? '🌙' : '☀️';
  }

  /* ---------------- 数字格式 ---------------- */
  function fmtNum(v) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return String(v);
    if (Object.is(v, -0)) return '0';
    const p = state.settings.precision;
    if (Math.abs(v) < 1e-12) return '0';
    const rounded = Number(v.toFixed(p));
    if (rounded === 0) return '0';
    const abs = Math.abs(rounded);
    if (abs >= 1e6 || abs < Math.pow(10, -p)) return v.toExponential(2).replace('e+', 'e');
    return String(rounded);
  }

  /* ---------------- 网格 ---------------- */
  function buildDimSelects() {
    $$('.sel-rows, .sel-cols').forEach((sel) => {
      sel.innerHTML = '';
      for (let n = 1; n <= MAX_DIM; n++) {
        const o = document.createElement('option');
        o.value = String(n);
        o.textContent = String(n);
        sel.appendChild(o);
      }
    });
    ['A', 'B'].forEach((k) => {
      $(`.sel-rows[data-slot="${k}"]`).value = String(state.slots[k].rows);
      $(`.sel-cols[data-slot="${k}"]`).value = String(state.slots[k].cols);
    });
  }

  function renderGrid(slot) {
    const s = state.slots[slot];
    const host = $(`.mini-grid[data-grid="${slot}"]`);
    host.innerHTML = '';
    host.style.gridTemplateColumns = `repeat(${s.cols}, auto)`;
    for (let i = 0; i < s.rows; i++) {
      for (let j = 0; j < s.cols; j++) {
        const input = document.createElement('input');
        input.className = 'home-cell';
        input.type = 'text';
        input.inputMode = 'decimal';
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.placeholder = '0';
        input.value = s.cells[i][j];
        input.addEventListener('input', () => {
          state.slots[slot].cells[i][j] = input.value;
          try { Parser.parseCell(input.value); input.classList.remove('invalid'); }
          catch (e) { input.classList.add('invalid'); }
          persist();
        });
        host.appendChild(input);
      }
    }
  }

  function resize(slot, rows, cols) {
    const s = state.slots[slot];
    const next = emptyCells(rows, cols);
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const old = s.cells[i] && s.cells[i][j];
        next[i][j] = old === undefined ? '' : old;
      }
    }
    s.rows = rows; s.cols = cols; s.cells = next;
    renderGrid(slot);
    persist();
  }

  function readMatrix(slot) {
    return Parser.parseMatrix(state.slots[slot].cells);
  }

  /* ---------------- 结果 ---------------- */
  function showError(msg) {
    const box = $('#errorBox');
    if (!msg) { box.hidden = true; box.textContent = ''; return; }
    box.hidden = false;
    box.textContent = msg;
  }

  function showResult(payload) {
    const box = $('#resultBox');
    box.innerHTML = '';
    if (payload.matrix) {
      const grid = document.createElement('div');
      grid.className = 'result-matrix';
      grid.style.gridTemplateColumns = `repeat(${payload.matrix[0].length}, auto)`;
      payload.matrix.forEach(row => row.forEach(v => {
        const c = document.createElement('div');
        c.className = 'result-cell';
        c.textContent = fmtNum(v);
        grid.appendChild(c);
      }));
      box.appendChild(grid);
    } else {
      const d = document.createElement('div');
      d.className = 'result-scalar';
      d.textContent = fmtNum(payload.scalar);
      box.appendChild(d);
    }
    showError('');
  }

  /* ---------------- 运算 ---------------- */
  function runOp(op) {
    try {
      const A = readMatrix('A');
      const B = readMatrix('B');
      let payload;
      if (op === 'add') payload = { matrix: M.add(A, B) };
      else if (op === 'sub') payload = { matrix: M.sub(A, B) };
      else if (op === 'mul') payload = { matrix: M.mul(A, B) };
      else if (op === 'transA') payload = { matrix: M.transpose(A) };
      else if (op === 'invA') payload = { matrix: M.inverse(A) };
      else if (op === 'detA') payload = { scalar: M.det(A) };
      else if (op === 'detB') payload = { scalar: M.det(B) };
      if (payload) showResult(payload);
    } catch (e) {
      $('#resultBox').innerHTML = '<div class="placeholder">—</div>';
      showError(e && e.message ? e.message : '运算失败');
    }
  }

  /* ---------------- 安装 ---------------- */
  let deferredPrompt = null;

  function setupInstall() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      ['#installBtn', '#installBtn2'].forEach((sel) => {
        const b = $(sel);
        if (b) b.textContent = '安装到桌面';
      });
    });

    const doInstall = async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        try { await deferredPrompt.userChoice; } catch (e) { /* 忽略 */ }
        deferredPrompt = null;
      } else {
        location.href = 'install.html';
      }
    };
    const b1 = $('#installBtn');
    const b2 = $('#installBtn2');
    if (b1) b1.addEventListener('click', doInstall);
    if (b2) b2.addEventListener('click', doInstall);
  }

  function registerSW() {
        /* 安全模式：停用 Service Worker（避免浏览器错误页），并清理旧注册 */
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.getRegistrations().then((regs) => {
            regs.forEach((r) => r.unregister());
          }).catch(() => {});
        }
        if (window.caches && caches.keys) {
          caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
        }
      }

      /* ---------------- 启动 ---------------- */
  function init() {
    const sharedTheme = window.SharedTheme ? window.SharedTheme.read() : null;
    if (sharedTheme) state.settings.theme = sharedTheme;

    applyTheme(state.settings.theme);
    buildDimSelects();
    ['A', 'B'].forEach(renderGrid);

    $$('.sel-rows').forEach((sel) => {
      sel.addEventListener('change', () => resize(sel.dataset.slot, Number(sel.value), state.slots[sel.dataset.slot].cols));
    });
    $$('.sel-cols').forEach((sel) => {
      sel.addEventListener('change', () => resize(sel.dataset.slot, state.slots[sel.dataset.slot].rows, Number(sel.value)));
    });
    $$('[data-act="clear"]').forEach((b) => {
      b.addEventListener('click', () => {
        const slot = b.dataset.slot;
        const s = state.slots[slot];
        s.cells = emptyCells(s.rows, s.cols);
        renderGrid(slot);
        persist();
      });
    });
    $$('[data-op]').forEach((b) => {
      b.addEventListener('click', () => runOp(b.dataset.op));
    });
    const themeBtn = $('#themeBtn');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
        applyTheme(state.settings.theme);
        Data.settings.save(state.settings);
      });
    }

    setupInstall();
    registerSW();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
