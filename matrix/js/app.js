/* =========================================================
   app.js —— 完整版界面逻辑
   依赖（按顺序加载）：cellparser / matrixcore / matrixstorage
   ========================================================= */
(function () {
  'use strict';

  const Parser = window.CellParser;
  const M = window.MatrixCore;
  const Storage = window.MatrixStorage;

  const MAX_DIM = 10;
  const BUILD = '2026-11-25.62';
  const OFFLINE_HOST = 'appassets.androidplatform.net';
  const isOfflineApp = () => location.host === OFFLINE_HOST;
  const APP_VERSION = 'v0.9.0';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const emptyCells = (rows, cols) => Array.from({ length: rows }, () => new Array(cols).fill(''));

  /* ---------------- 状态 ---------------- */

  const state = {
    settings: Data.settings.load(),
    history: Data.history.load(),
    slots: {
      A: { rows: 3, cols: 3, cells: emptyCells(3, 3), transform: null, preset: null },
      B: { rows: 3, cols: 3, cells: emptyCells(3, 3), transform: null, preset: null }
    },
    names: { A: 'A', B: 'B' },
    mulOrder: 'AB',
    result: null,
    insertTarget: null,
    clipText: ''          // 内部剪贴板：系统剪贴板不可用时的兜底
  };

  /* 恢复上次的命名与乘法顺序 */
  if (state.settings.names) {
    state.names.A = String(state.settings.names.A || 'A').slice(0, 12) || 'A';
    state.names.B = String(state.settings.names.B || 'B').slice(0, 12) || 'B';
  }
  if (state.settings.mulOrder === 'BA') state.mulOrder = 'BA';

  /* 恢复上次的 A/B */
  (function restoreSlots() {
    const saved = Data.slots.load();
    if (!saved) return;
    ['A', 'B'].forEach((k) => {
      const s = saved[k];
      if (!s) return;
      state.slots[k] = {
        rows: Math.min(MAX_DIM, Math.max(1, s.rows)),
        cols: Math.min(MAX_DIM, Math.max(1, s.cols)),
        cells: s.cells.map(r => r.map(v => String(v))),
        transform: s.transform === 'transpose' || s.transform === 'inverse' ? s.transform : null,
        preset: typeof s.preset === 'string' ? s.preset : null
      };
    });
  })();

  /* ---------------- 数字格式化 ---------------- */

  function normalizeCellText(value) {
    return String(value == null ? '' : value)
      .replace(/\u00a0/g, ' ')
      .replace(/[−–—]/g, '-')
      .replace(/×/g, '*')
      .replace(/·/g, '*')
      .replace(/÷/g, '/')
      .replace(/π/g, 'pi')
      .replace(/°/g, '*pi/180')
      .replace(/（/g, '(')
      .replace(/）/g, ')')
      .replace(/＋/g, '+')
      .replace(/－/g, '-')
      .replace(/＊/g, '*')
      .replace(/／/g, '/')
      .replace(/＾/g, '^')
      .replace(/，/g, ',');
  }

  function fmtNum(v) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return String(v);
    if (Object.is(v, -0)) return '0';
    const p = state.settings.precision;
    if (Math.abs(v) < 1e-12) return '0';
    const rounded = Number(v.toFixed(p));
    if (rounded === 0) return '0';
    const abs = Math.abs(rounded);
    if (abs >= 1e6 || abs < Math.pow(10, -p)) {
      return v.toExponential(2).replace('e+', 'e');
    }
    return String(rounded);
  }

  /* ---------------- 提示 ---------------- */

  let toastTimer = null;
  function toast(msg) {
    if (window.Layer) { window.Layer.toast(msg); return; }
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.hidden = true; }, 2600);
  }

  function showError(msg) {
    const box = $('#errorBox');
    if (!msg) { box.hidden = true; box.textContent = ''; return; }
    box.hidden = false;
    box.textContent = msg;
  }

  /* ---------------- 主题 / 精度 ---------------- */

  function applyTheme(theme) {
    if (window.SharedTheme) window.SharedTheme.write(theme);
    document.documentElement.setAttribute('data-theme', theme);
    $('#themeBtn').textContent = theme === 'dark' ? '🌙' : '☀️';
    $('#themeBtn').title = theme === 'dark' ? '切换为浅色' : '切换为深色';
    const radio = document.querySelector(`input[name="setTheme"][value="${theme}"]`);
    if (radio) radio.checked = true;
  }

  /** 默认输入方式：逐格 / 一行 */
  function applyInputMode() {
    const mode = state.settings.inputMode === 'oneline' ? 'oneline' : 'grid';
    document.body.dataset.input = mode;
    const radio = document.querySelector(`input[name="setInput"][value="${mode}"]`);
    if (radio) radio.checked = true;
  }

  function saveSettings() {
    Data.settings.save(state.settings);
  }

  /* ---------------- 矩阵命名 / 乘法顺序 ---------------- */

  function N(slot) { return state.names[slot] || slot; }

  function refreshMulLabels() {
    const first = state.mulOrder === 'AB' ? N('A') : N('B');
    const second = state.mulOrder === 'AB' ? N('B') : N('A');
    const btn = $('#opMulBtn');
    if (btn) btn.textContent = `${first} × ${second}`;
    const labAB = $('[data-mul-label="AB"]');
    const labBA = $('[data-mul-label="BA"]');
    if (labAB) labAB.textContent = `${N('A')} × ${N('B')}`;
    if (labBA) labBA.textContent = `${N('B')} × ${N('A')}`;
  }

  /** 选 B×A 时，上方两块矩阵左右位置也跟着换 */
  function applySlotOrder() {
    const a = $('.slot[data-slot="A"]');
    const b = $('.slot[data-slot="B"]');
    if (!a || !b) return;
    const rev = state.mulOrder === 'BA';
    a.style.order = rev ? '2' : '1';
    b.style.order = rev ? '1' : '2';
  }

  function applyNames() {
    ['A', 'B'].forEach((k) => {
      const inp = $(`[data-name="${k}"]`);
      if (inp && document.activeElement !== inp) inp.value = state.names[k];
    });
    const a = N('A');
    const b = N('B');
    const set = (op, label) => {
      const el = document.querySelector(`.op-btn[data-op="${op}"]`);
      if (el) el.textContent = label;
    };
    set('add', `${a} + ${b}`);
    set('sub', `${a} − ${b}`);
    set('pow', `${a}ⁿ`);
    set('detA', `det ${a}`);
    set('detB', `det ${b}`);
    set('rankA', `秩 ${a}`);
    set('rankB', `秩 ${b}`);
    set('rrefA', `最简形 ${a}`);
    set('rrefB', `最简形 ${b}`);
    set('transA', `${a}ᵀ`);
    set('invA', `${a}⁻¹`);
    refreshMulLabels();
    applySlotOrder();
  }

  function setMulOrder(order) {
    state.mulOrder = order === 'BA' ? 'BA' : 'AB';
    state.settings.mulOrder = state.mulOrder;
    saveSettings();
    const radio = document.querySelector(`input[name="mulOrder"][value="${state.mulOrder}"]`);
    if (radio) radio.checked = true;
    applyNames();
    updateDimHint();
  }

  /* ---------------- 矩阵槽 ---------------- */

  function slotEl(slot) { return $(`.slot[data-slot="${slot}"]`); }

  function makeDimButton(slot, dim, delta) {
    const isRows = dim === 'rows';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dim-step';
    btn.dataset.slot = slot;
    btn.dataset.dim = dim;
    btn.dataset.delta = String(delta);
    btn.textContent = delta < 0 ? '−' : '+';
    const action = delta < 0 ? '减一' : '加一';
    btn.setAttribute('aria-label', `${slot} ${isRows ? '行数' : '列数'}${action}`);
    btn.title = isRows
      ? (delta < 0 ? '行数减一' : '行数加一')
      : (delta < 0 ? '列数减一' : '列数加一');
    return btn;
  }

  function wrapDimControls() {
    $$('.dims label').forEach((label) => {
      if (label.closest('.dim-control')) return;
      const sel = label.querySelector('.sel-rows, .sel-cols');
      if (!sel) return;
      const dim = sel.classList.contains('sel-rows') ? 'rows' : 'cols';
      const slot = sel.dataset.slot;
      const control = document.createElement('div');
      control.className = 'dim-control';
      label.parentNode.insertBefore(control, label);
      control.appendChild(makeDimButton(slot, dim, -1));
      control.appendChild(label);
      control.appendChild(makeDimButton(slot, dim, 1));
    });
    updateDimButtons();
  }

  function updateDimButtons() {
    $$('.dim-step').forEach((btn) => {
      const s = state.slots[btn.dataset.slot];
      if (!s) return;
      const value = btn.dataset.dim === 'rows' ? s.rows : s.cols;
      const delta = Number(btn.dataset.delta);
      btn.disabled = (delta < 0 && value <= 1) || (delta > 0 && value >= MAX_DIM);
    });
  }

  function buildDimSelects() {
    $$('.sel-rows, .sel-cols').forEach((sel) => {
      sel.innerHTML = '';
      for (let n = 1; n <= MAX_DIM; n++) {
        const opt = document.createElement('option');
        opt.value = String(n);
        opt.textContent = String(n);
        sel.appendChild(opt);
      }
    });
    ['A', 'B'].forEach((k) => {
      $(`.sel-rows[data-slot="${k}"]`).value = String(state.slots[k].rows);
      $(`.sel-cols[data-slot="${k}"]`).value = String(state.slots[k].cols);
    });
    wrapDimControls();
  }

  function resizeSlot(slot, rows, cols) {
    state.slots[slot].preset = null;
    const s = state.slots[slot];
    const next = emptyCells(rows, cols);
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const old = s.cells[i] && s.cells[i][j];
        next[i][j] = old === undefined ? '' : old;
      }
    }
    s.rows = rows;
    s.cols = cols;
    s.cells = next;
    const rowSel = $(`.sel-rows[data-slot="${slot}"]`);
    const colSel = $(`.sel-cols[data-slot="${slot}"]`);
    if (rowSel) rowSel.value = String(rows);
    if (colSel) colSel.value = String(cols);
    renderGrid(slot);
    persistSlots();
    updateDimHint();
  }

  function renderGrid(slot) {
    const s = state.slots[slot];
    const host = $(`.grid[data-grid="${slot}"]`);
    host.innerHTML = '';
    host.style.gridTemplateColumns = `repeat(${s.cols}, auto)`;

    for (let i = 0; i < s.rows; i++) {
      for (let j = 0; j < s.cols; j++) {
        const input = document.createElement('input');
        input.className = 'cell-input';
        input.type = 'text';
        input.inputMode = 'text';
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.placeholder = '0';
        input.dataset.row = String(i);
        input.dataset.col = String(j);
        input.value = s.cells[i][j];
        input.addEventListener('input', () => {
      state.slots[slot].preset = null;
          state.slots[slot].cells[i][j] = input.value;
          validateCell(input);
          updateDimHint();
          schedulePersistSlots();
        });
        input.addEventListener('compositionend', () => validateCell(input));
        input.addEventListener('blur', () => validateCell(input));
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            moveFocus(slot, i, j, e.shiftKey ? -1 : 1);
          }
        });
        host.appendChild(input);
      }
    }

    updateDimButtons();
    $(`[data-dim="${slot}"]`).textContent = `${s.rows} × ${s.cols}`;
    updateBadge(slot);
  }

  function validateCell(input) {
    const v = normalizeCellText(input.value).trim();
    if (v === '') { input.classList.remove('invalid'); return; }
    if (cellHasParameter(v)) {
      input.classList.toggle('invalid', !symbolicCellValid(v));
      return;
    }
    try {
      Parser.parseCell(v);
      input.classList.remove('invalid');
    } catch (e) {
      input.classList.add('invalid');
    }
  }

  function moveFocus(slot, i, j, step) {
    const inputs = $$(`.grid[data-grid="${slot}"] .cell-input`);
    const idx = inputs.indexOf(document.activeElement);
    const next = inputs[idx + step];
    if (next) next.focus();
  }

  function updateBadge(slot) {
    const badge = $(`[data-badge="${slot}"]`);
    const s = state.slots[slot];
    if (!s.transform) {
      badge.hidden = true;
      badge.textContent = '';
    } else {
      badge.hidden = false;
      badge.textContent = s.transform === 'transpose' ? `本次运算用 ${N(slot)}ᵀ` : `本次运算用 ${N(slot)}⁻¹`;
    }
    $$(`.btn.mini[data-slot="${slot}"]`).forEach((b) => {
      b.classList.toggle('active', s.transform === b.dataset.transform);
    });
  }

  /* 读取并解析槽里的矩阵（原始输入） */
  function readMatrix(slot) {
    const s = state.slots[slot];
    return Parser.parseMatrix(s.cells.map(row => row.map(normalizeCellText)));
  }

  /* 应用 ᵀ / ⁻¹ 之后参与运算的矩阵 */
  function effectiveMatrix(slot) {
    const m = readMatrix(slot);
    const t = state.slots[slot].transform;
    if (t === 'transpose') return M.transpose(m);
    if (t === 'inverse') return M.inverse(m);
    return m;
  }

  /* ---------------- 持久化 ---------------- */

  let persistTimer = null;
  function schedulePersistSlots() {
    clearTimeout(persistTimer);
    persistTimer = setTimeout(persistSlots, 400);
  }
  function persistSlots() {
    Data.slots.save(state.slots);
  }
  function persistHistory() {
    Data.history.save(state.history);
  }

  /* ---------------- 尺寸提示 ---------------- */

  function updateDimHint() {
    const el = $('#dimHint');
    el.className = 'dim-hint';
    if (['A', 'B'].some(slot => rawCells(slot).some(row => row.some(cellHasParameter)))) {
      el.textContent = '含参数矩阵：运算时使用符号引擎';
      el.classList.add('good');
      refreshMulLabels();
      return;
    }
    try {
      const A = effectiveMatrix('A');
      const B = effectiveMatrix('B');
      const order = state.mulOrder;
      const left = order === 'AB' ? A : B;
      const right = order === 'AB' ? B : A;
      const leftName = order === 'AB' ? N('A') : N('B');
      const rightName = order === 'AB' ? N('B') : N('A');
      const ok = left[0].length === right.length;
      if (ok) {
        el.textContent = `✓ 可以相乘（${left.length}×${left[0].length}）×（${right.length}×${right[0].length}）`;
        el.classList.add('good');
        $('#opMulBtn').classList.add('primary');
        $('#opMulBtn').textContent = `${leftName} × ${rightName}`;
      } else {
        el.textContent = `× 不能相乘：左 ${left.length}×${left[0].length}，右 ${right.length}×${right[0].length}（左边列数要等于右边行数）`;
        el.classList.add('bad');
        $('#opMulBtn').classList.remove('primary');
        $('#opMulBtn').textContent = `${leftName} × ${rightName}`;
      }
    } catch (e) {
      el.textContent = e.message || '';
      el.classList.add('bad');
    }
  }

  /* ---------------- 结果 ---------------- */

  function wrapExprHtml(html) {
    return window.ExprViewer ? window.ExprViewer.wrapHtml(html) : html;
  }

  function renderMatrix(data, host, cellClass) {
    host.innerHTML = '';
    const grid = document.createElement('div');
    grid.className = 'result-matrix';
    grid.style.gridTemplateColumns = `repeat(${data[0].length}, minmax(64px, var(--expr-cell-max, 420px)))`;
    data.forEach(row => row.forEach(v => {
      const c = document.createElement('div');
      c.className = cellClass;
      c.innerHTML = wrapExprHtml(exactHtml(v));
      grid.appendChild(c);
    }));
    host.appendChild(grid);
    return grid;
  }

  function showResult(label, payload) {
    showError('');
    state.result = { label, type: payload.matrix ? 'matrix' : 'scalar', data: payload.matrix || payload.scalar, symbolic: !!payload.symbolic };
    $('#resultLabel').textContent = label;
    const body = $('#resultBody');
    body.innerHTML = '';

    if (payload.matrix) {
      renderMatrix(payload.matrix, body, 'result-cell');
    } else {
      const div = document.createElement('div');
      div.className = 'result-scalar';
      div.innerHTML = wrapExprHtml(exactHtml(payload.scalar));
      body.appendChild(div);
    }
    if (window.ExprViewer) window.ExprViewer.scan(body);
    if (window.SpecialFunctions) {
      const source = payload.matrix
        ? payload.matrix.map(row => row.map(v => String(v)).join(' ')).join(' ')
        : String(payload.scalar);
      window.SpecialFunctions.attachText(body, source);
    }
    $('#copyBtn').disabled = false;
    $('#saveBtn').disabled = !payload.matrix;
  }

  function clearResult() {
    state.result = null;
    $('#resultLabel').textContent = '结果';
    $('#resultBody').innerHTML = '<div class="placeholder">选一个运算，结果会显示在这里</div>';
    $('#copyBtn').disabled = true;
    $('#saveBtn').disabled = true;
    showError('');
  }

  /* ---------------- 运算 ---------------- */

  const OPS = {
    add: () => ({ label: `${N('A')} + ${N('B')}`, matrix: M.add(effectiveMatrix('A'), effectiveMatrix('B')) }),
    sub: () => ({ label: `${N('A')} − ${N('B')}`, matrix: M.sub(effectiveMatrix('A'), effectiveMatrix('B')) }),
    mul: () => {
      const order = state.mulOrder;
      const A = effectiveMatrix('A');
      const B = effectiveMatrix('B');
      return order === 'AB'
        ? { label: `${N('A')} × ${N('B')}`, matrix: M.mul(A, B) }
        : { label: `${N('B')} × ${N('A')}`, matrix: M.mul(B, A) };
    },
    pow: (presetPower) => {
      let n;
      if (typeof presetPower === 'number') {
        n = presetPower;
      } else {
        const raw = window.prompt(`${N('A')} 的几次方？（整数，−99 ~ 99；0 得单位矩阵，负数先求逆）`, '2');
        if (raw === null) return null;
        n = Number(raw.trim());
      }
      if (!Number.isInteger(n)) throw new M.MatrixError('BAD_POWER', '指数必须是整数');
      const A = effectiveMatrix('A');
      return { label: `${N('A')}^${n}`, matrix: M.pow(A, n) };
    },
    detA: () => ({ label: `det ${N('A')}`, scalar: M.det(effectiveMatrix('A')) }),
    detB: () => ({ label: `det ${N('B')}`, scalar: M.det(effectiveMatrix('B')) }),
    rankA: () => ({ label: `秩 ${N('A')}`, scalar: M.rank(effectiveMatrix('A')) }),
    rankB: () => ({ label: `秩 ${N('B')}`, scalar: M.rank(effectiveMatrix('B')) }),
    rrefA: () => ({ label: `最简形 ${N('A')}`, matrix: M.rref(effectiveMatrix('A')) }),
    rrefB: () => ({ label: `最简形 ${N('B')}`, matrix: M.rref(effectiveMatrix('B')) }),
    transA: () => ({ label: `${N('A')}ᵀ`, matrix: M.transpose(readMatrix('A')) }),
    invA: () => ({ label: `${N('A')}⁻¹`, matrix: M.inverse(readMatrix('A')) })
  };

  const MATRIX_API_BASE = window.MATRIX_API_BASE || 'https://renfen123.pythonanywhere.com';

  function rawCells(slot) {
    return state.slots[slot].cells.map(row => row.map(v => {
      const t = String(v == null ? '' : v).trim();
      return t === '' ? '0' : t;
    }));
  }

  function cellHasParameter(value) {
    const stripped = normalizeCellText(value)
      .replace(/\b(asin|acos|atan|sin|cos|tan|sqrt|abs|ln|log|exp|pi|e)\b/g, '')
      .replace(/[°π]/g, '');
    return /[A-Za-z\u0370-\u03FF]/.test(stripped);
  }

  const SYMBOLIC_FUNCS = /^(sin|cos|tan|asin|acos|atan|sqrt|abs|ln|log|exp)$/;
  const SYMBOLIC_CONSTS = /^(pi|e)$/;

  function symbolicCellValid(value) {
    const v = normalizeCellText(value).trim();
    if (!v) return true;
    if (!/^[0-9A-Za-z\u0370-\u03FF+\-*/^().,\s]+$/.test(v)) return false;
    const ids = v.match(/[A-Za-z\u0370-\u03FF]+/g) || [];
    for (const id of ids) {
      if (id.length === 1) continue;
      if (!SYMBOLIC_FUNCS.test(id) && !SYMBOLIC_CONSTS.test(id)) return false;
    }
    if (/\(\s*\)/.test(v)) return false;
    if (/[+\-*/^]\s*$/.test(v)) return false;
    if (/^[*/^]/.test(v)) return false;
    let depth = 0;
    for (const ch of v) {
      if (ch === '(') depth += 1;
      if (ch === ')') depth -= 1;
      if (depth < 0) return false;
    }
    return depth === 0;
  }

  function opSlots(op) {
    if (op === 'add' || op === 'sub' || op === 'mul') return ['A', 'B'];
    if (op === 'detB' || op === 'rankB' || op === 'rrefB') return ['B'];
    return ['A'];
  }

  function hasSymbolicInput(op) {
    return opSlots(op).some(slot => rawCells(slot).some(row => row.some(cellHasParameter)));
  }

  function hasExactSymbolicInput() {
    return rawCells('A').some(row => row.some((value) => {
      const text = String(value || '');
      return /\b(sin|cos|tan|asin|acos|atan|sqrt|ln|log|exp|pi)\b/.test(text) || /[°π]/.test(text);
    }));
  }

  function symbolicLabel(op, power) {
    const a = N('A');
    const b = N('B');
    const order = state.mulOrder;
    if (op === 'add') return a + ' + ' + b;
    if (op === 'sub') return a + ' − ' + b;
    if (op === 'mul') return order === 'AB' ? a + ' × ' + b : b + ' × ' + a;
    if (op === 'pow') return a + '^' + power;
    if (op === 'detA') return 'det ' + a;
    if (op === 'detB') return 'det ' + b;
    if (op === 'rankA') return '秩 ' + a;
    if (op === 'rankB') return '秩 ' + b;
    if (op === 'rrefA') return '最简形 ' + a;
    if (op === 'rrefB') return '最简形 ' + b;
    if (op === 'transA') return a + 'ᵀ';
    if (op === 'invA') return a + '⁻¹';
    return op;
  }

  async function runSymbolicOp(op) {
    let power = 2;
    if (op === 'pow') {
      const raw = window.prompt(N('A') + ' 的几次方？（整数，−99 ~ 99；0 得单位矩阵，负数先求逆）', '2');
      if (raw === null) return;
      power = Number(String(raw).trim());
      if (!Number.isInteger(power)) {
        showError('指数必须是整数');
        return;
      }
    }

    const order = state.mulOrder;
    let matrixA = rawCells('A');
    let matrixB = rawCells('B');
    let transformA = state.slots.A.transform || null;
    let transformB = state.slots.B.transform || null;
    const body = { tool: 'matrix', operation: op, A: matrixA, B: matrixB, transformA, transformB };
    if (op === 'pow') body.power = power;
    if (op === 'mul' && order === 'BA') {
      body.A = matrixB;
      body.B = matrixA;
      body.transformA = transformB;
      body.transformB = transformA;
    }
    if (op === 'transA' || op === 'invA') body.transformA = null;

    showError('');
    $('#resultBody').innerHTML = '<div class="placeholder">正在用符号引擎计算…</div>';
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 45000);
      const response = await fetch(MATRIX_API_BASE + '/api/compute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timer);
      const data = await response.json();
      if (!data || !data.ok) throw new Error((data && data.error) || '符号计算失败');
      if (data.matrix) {
        showResult(symbolicLabel(op, power), { matrix: data.matrix, symbolic: true });
      } else {
        showResult(symbolicLabel(op, power), { scalar: data.scalar, symbolic: true });
      }
    } catch (error) {
      $('#resultBody').innerHTML = '<div class="placeholder">—</div>';
      const msg = error && error.message ? error.message : '网络错误';
      showError(msg.includes('未知的计算模块')
        ? '符号矩阵服务尚未更新：请把最新 server.py 上传到 PythonAnywhere 并 Reload。'
        : '含参数的矩阵需要联网使用符号服务：' + msg);
    }
  }

  function isPowerLookupCandidate(M) {
    if (!Array.isArray(M) || !M.length || !Array.isArray(M[0])) return false;
    const rows = M.length;
    const cols = M[0].length;
    if (rows !== cols) return false;

    let diagonal = true;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        if (i !== j && Math.abs(M[i][j]) > 1e-9) { diagonal = false; break; }
      }
      if (!diagonal) break;
    }
    if (diagonal) return true;

    if (rows !== 2) return false;
    const a = M[0][0];
    const b = M[1][0];
    return Math.abs(M[1][1] - a) < 1e-7 &&
      Math.abs(M[0][1] + b) < 1e-7;
  }

  async function lookupPowerFormula(power) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const response = await fetch(MATRIX_API_BASE + '/api/compute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool: 'matrix',
          operation: 'pow',
          lookupOnly: true,
          power,
          A: rawCells('A'),
          transformA: state.slots.A.transform || null,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      const data = await response.json();
      if (data && data.ok && data.found && data.matrix) return data.matrix;
    } catch (e) { /* 网络不可用时退回本地快速幂 */ }
    return null;
  }

  async function runNumericPower() {
    const raw = window.prompt(`${N('A')} 的几次方？（整数，−99 ~ 99；0 得单位矩阵，负数先求逆）`, '2');
    if (raw === null) return;
    const n = Number(String(raw).trim());
    if (!Number.isInteger(n)) { showError('指数必须是整数'); return; }
    if (n < -99 || n > 99) { showError('幂指数必须在 −99 到 99 之间'); return; }

    let M;
    try {
      M = effectiveMatrix('A');
    } catch (e) {
      showError(e && e.message ? e.message : '矩阵读取失败');
      return;
    }

    if (isPowerLookupCandidate(M)) {
      const formulaMatrix = await lookupPowerFormula(n);
      if (formulaMatrix) {
        showError('');
        showResult(`${N('A')}^${n}`, { matrix: formulaMatrix });
        rememberInputs();
        return;
      }
    }

    try {
      const payload = OPS.pow(n);
      if (!payload) return;
      showError('');
      showResult(payload.label, payload);
      rememberInputs();
      maybeAnimate('pow');
    } catch (e) {
      showError(e && e.message ? e.message : '运算失败');
      $('#resultBody').innerHTML = '<div class="placeholder">—</div>';
    }
  }

  const OP_LABELS = {
    add: '加法', sub: '减法', mul: '乘法', pow: '幂运算',
    detA: '行列式', detB: '行列式', rankA: '秩', rankB: '秩',
    transA: '转置', invA: '求逆'
  };

  async function runOp(op) {
    clearQfPanel();
    if (hasSymbolicInput(op)) { await runSymbolicOp(op); return; }
    if (op === 'pow' && hasExactSymbolicInput()) { await runSymbolicOp(op); return; }
    if (op === 'pow') { await runNumericPower(); return; }
    try {
      const payload = OPS[op]();
      if (!payload) return;
      showResult(payload.label, payload);
      rememberInputs();
      maybeAnimate(op);
    } catch (e) {
      showError(e && e.message ? e.message : '运算失败');
      $('#resultBody').innerHTML = '<div class="placeholder">—</div>';
    }
  }

  /* ---------------- 动画 ---------------- */

  function maybeAnimate(op) {
    if (!window.Anim || !state.settings.animations) return;

    try {
      if (op === 'mul') {
        const order = state.mulOrder;
        const first = order === 'AB' ? effectiveMatrix('A') : effectiveMatrix('B');
        const second = order === 'AB' ? effectiveMatrix('B') : effectiveMatrix('A');
        const R = M.mul(first, second);

        /* 大矩阵精简：超过 5×5 不播动画 */
        if (first.length * second[0].length > 25) {
          toast('矩阵较大，已跳过动画（可在顶部关闭动画）');
          return;
        }
        window.Anim.playMul({
          A: first, B: second, R,
          labelA: order === 'AB' ? N('A') : N('B'),
          labelB: order === 'AB' ? N('B') : N('A'),
          title: `${order === 'AB' ? N('A') + ' × ' + N('B') : N('B') + ' × ' + N('A')} 乘法`,
        });
        return;
      }

      const pick = op.endsWith('B') ? 'B' : 'A';
      const target = op === 'transA' ? 'A' : pick;
      const mat = ((op === 'rrefA' || op === 'rrefB') ? effectiveMatrix(target) : readMatrix(target));

      if (mat.length * mat[0].length > 36) {
        toast('矩阵较大，已跳过动画');
        return;
      }

      if (op === 'transA') window.Anim.playTranspose({ A: mat });
      else if (op === 'detA' || op === 'detB') window.Anim.playDet({ A: mat });
      else if (op === 'rankA' || op === 'rankB') window.Anim.playRank({ A: mat });
      else if (op === 'rrefA' || op === 'rrefB') window.Anim.playRref({ A: mat, label: N(target) });
      else if (op === 'invA') window.Anim.playInverse({ A: mat });
    } catch (e) {
      console.warn('动画播放失败：', e);
    }
  }

  /* 把用到的输入矩阵存进历史（跳过全 0） */
  function rememberInputs() {
    const isZero = (m) => m.every(r => r.every(v => v === 0));
    ['A', 'B'].forEach((k) => {
      try {
        const slot = state.slots[k];
        if (slot.preset) return;          /* 一键插入的矩阵不进历史（随机矩阵除外） */
        const m = readMatrix(k);
        if (!isZero(m)) state.history = Data.history.push(state.history, m);
      } catch (e) { /* 输入有误就不存 */ }
    });
    persistHistory();
    renderHistory();
    if (window.Sync) window.Sync.onLocalChange();
  }

  /* ---------------- 复制 / 存历史 ---------------- */

  function copyResult() {
    if (!state.result) return;
    let text;
    if (state.result.type === 'matrix') {
      const plain = v => (window.Format && Format.plainNumber ? Format.plainNumber(v) : fmtNum(v));
      text = state.result.data.map(row => row.map(plain).join('\t')).join('\n');
    } else {
      const plain = v => (window.Format && Format.plainNumber ? Format.plainNumber(v) : fmtNum(v));
      text = plain(state.result.data);
    }
    state.clipText = text;          /* 内部兜底：系统剪贴板读不到时仍可粘贴 */
    const done = () => toast('已复制');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('复制失败'); }
    ta.remove();
  }

  function saveResultToHistory() {
    if (!state.result || state.result.type !== 'matrix') return;
    state.history = Data.history.push(state.history, state.result.data);
    persistHistory();
    renderHistory();
    if (window.Sync) window.Sync.onLocalChange();
    toast('已存入历史');
  }

  /** 直接保存某个槽位当前的矩阵（不用先运算） */
  function saveSlotMatrix(slot) {
    try {
      const m = readMatrix(slot);
      state.history = Data.history.push(state.history, m, N(slot));
      persistHistory();
      renderHistory();
      if (window.Sync) window.Sync.onLocalChange();
      toast(`已把 ${N(slot)} 存进历史`);
    } catch (e) {
      showError(e && e.message ? e.message : '保存失败');
    }
  }

  /** 一行输入：按从左到右、从上到下依次填入 */
  function applyOneLine(slot, raw) {
    const s = state.slots[slot];
    const parts = String(raw || '').trim().split(/[\s,，;；]+/).filter(Boolean);
    if (!parts.length) return;

    const need = s.rows * s.cols;
    if (parts.length !== need) {
      toast(`需要 ${need} 个数（${s.rows}×${s.cols}），你填了 ${parts.length} 个`);
      return;
    }
    let k = 0;
    for (let i = 0; i < s.rows; i++) {
      for (let j = 0; j < s.cols; j++) s.cells[i][j] = parts[k++];
    }
    s.preset = null;
    renderGrid(slot);
    persistSlots();
    updateDimHint();
    toast(`已填入 ${s.rows}×${s.cols}`);
  }

  /* ---------------- 二次型简化 ---------------- */


  /* 显示相关实现已移到界面层 js/format-ui.js */
  const fmt = () => window.Format || {};
  function fracHtml(top, bottom) { return fmt().fracHtml(top, bottom); }
  function exactHtml(v) {
    if (typeof v === 'string') return fmt().exprHtml ? fmt().exprHtml(v) : String(v);
    return fmt().htmlNumber(v);
  }
  function complexHtml(z) { return fmt().complexHtml(z); }
  function formatMathText(text) { return fmt().mathText(text); }

  /* ---------------- 二次型（界面实现在 js/ui-quadform.js） ---------------- */

  function clearQfPanel() { window.QuadFormUI.clear(); }
  function qfRun(method) { window.QuadFormUI.run(method); }
  function qfAction(act) { window.QuadFormUI.action(act); }

  let LATEST_BUILD = null;

  function renderBuildInfo() {
    const el = $('#buildInfo');
    if (!el) return;
    if (LATEST_BUILD && LATEST_BUILD !== BUILD) {
      el.innerHTML = `版本：v0.9.0 · 构建 ${BUILD} · <b>发现新版本 ${LATEST_BUILD}（点此更新）</b>`;
      el.classList.add('can-update');
      el.onclick = isOfflineApp() ? function () { location.href = 'https://matrix-calc-app.pages.dev/install'; } : forceUpdate;
    } else {
      el.innerHTML = `版本：v0.9.0 · 构建 ${BUILD}` + (LATEST_BUILD ? ' · <b>已是最新</b>' : '');
      el.classList.remove('can-update');
      el.onclick = null;
    }
  }

  async function checkLatestVersion(opts) {
    const manual = !!(opts && opts.manual);
    const hint = document.getElementById('updateHint');
    if (manual && hint) hint.textContent = '正在检查…';
    if (manual) toast('正在检查更新…');
    try {
      const base = isOfflineApp() ? 'https://matrix-calc-app.pages.dev/' : './';
      const res = await fetch(base + 'version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) { if (manual) toast('检查失败，请稍后再试'); return; }
      const data = await res.json();
      LATEST_BUILD = data.build || null;
      renderBuildInfo();
      if (manual) {
        if (LATEST_BUILD && LATEST_BUILD !== BUILD) {
          toast('发现新版本 ' + LATEST_BUILD + '，点版本号更新');
          if (hint) hint.innerHTML = '发现新版本 <b>' + LATEST_BUILD + '</b>，点下面版本号更新';
        } else if (LATEST_BUILD) {
          toast('已是最新版本 ' + BUILD);
          if (hint) hint.textContent = '已是最新版本';
        } else {
          toast('检查失败，请稍后再试');
          if (hint) hint.textContent = '检查失败，请稍后再试';
        }
      }
    } catch (e) {
      if (manual) toast('离线状态，无法检查更新');
    }
  }

  async function forceUpdate() {
    toast('正在更新…');
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const r of regs) { await r.unregister(); }
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    } catch (e) { /* 忽略 */ }
    location.reload();
  }

  /* ---------------- 历史 ---------------- */

  function renderHistory() {
    window.HistoryUI.render($('#historyList'), state.history, {
      countEl: $('#historyCount'),
      max: Data.history.max(),
      fmt: fmtNum,
      onLoad: loadIntoSlot,
      onRename: renameItem,
      onDelete: deleteHistoryItem
    });
  }

  function deleteHistoryItem(item) {
    state.history = Data.history.remove(state.history, item.id);
    persistHistory();
    renderHistory();
    if (window.Sync) {
      window.Sync.recordDelete(item.id);
      window.Sync.onLocalChange();
    }
  }

  function renameItem(item) {
    const name = window.prompt('给这个矩阵起个名字', item.name);
    if (name === null) return;
    state.history = Data.history.rename(state.history, item.id, name);
    persistHistory();
    renderHistory();
    if (window.Sync) window.Sync.onLocalChange();
  }

  function loadIntoSlot(slot, item) {
    state.slots[slot].preset = null;
    const s = state.slots[slot];
    s.rows = item.rows;
    s.cols = item.cols;
    s.cells = item.data.map(r => r.map(v => String(v)));
    $(`.sel-rows[data-slot="${slot}"]`).value = String(s.rows);
    $(`.sel-cols[data-slot="${slot}"]`).value = String(s.cols);
    renderGrid(slot);
    persistSlots();
    updateDimHint();
    toast(`已载入 ${slot}`);
  }

  /* ---------------- 插入常用矩阵 ---------------- */

  function openInsertMenu(btn, slot) {
    const menu = $('#insertMenu');
    const rect = btn.getBoundingClientRect();
    menu.style.left = `${rect.left + window.scrollX}px`;
    menu.style.top = `${rect.bottom + window.scrollY + 6}px`;
    menu.hidden = false;
    state.insertTarget = slot;
  }
  function closeInsertMenu() { $('#insertMenu').hidden = true; }

  function insertMatrix(kind) {
    const slot = state.insertTarget;
    if (!slot) return;
    const s = state.slots[slot];
    const rows = s.rows, cols = s.cols;
    const cells = emptyCells(rows, cols);

    const fill = (fn) => {
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) cells[i][j] = String(fn(i, j));
    };

    if (kind === 'identity') {
      if (rows !== cols) { toast('单位矩阵要求方阵'); return; }
      fill((i, j) => (i === j ? 1 : 0));
    } else if (kind === 'zeros') {
      fill(() => 0);
    } else if (kind === 'ones') {
      fill(() => 1);
    } else if (kind === 'diag') {
      if (rows !== cols) { toast('对角矩阵要求方阵'); return; }
      fill((i, j) => (i === j ? (i + 1) : 0));
    } else if (kind === 'random') {
      fill(() => Math.floor(Math.random() * 10));
    }

    s.cells = cells;
    s.preset = (kind === 'random') ? null : kind;
    renderGrid(slot);
    persistSlots();
    updateDimHint();
    toast('已插入');
  }

  /* ---------------- 粘贴 ---------------- */

  async function readClipboardText() {
    let text = '';
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const c = await navigator.clipboard.readText();
        if (c && c.trim()) text = c;
      }
    } catch (e) { /* 没有权限，使用内部兜底 */ }

    if (!text && state.clipText) text = state.clipText;
    return text;
  }

  async function pasteInto(slot) {
    let text = await readClipboardText();

    if (!text || !text.trim()) {
      text = window.prompt('把 Excel 里的数字复制过来粘贴（一行一个矩阵行，用 Tab 或空格分隔）', '');
      if (text === null) return;
    }
    const lines = text.replace(/\r/g, '').split('\n').filter(l => l.trim() !== '');
    if (!lines.length) { toast('没有可粘贴的内容'); return; }

    const grid = lines.map(l => l.trim().split(/[\t,;]+|\s{2,}/).map(x => x.trim()).filter(x => x !== ''));
    const rows = grid.length;
    const cols = Math.max.apply(null, grid.map(r => r.length));
    if (rows > MAX_DIM || cols > MAX_DIM) { toast(`最多 ${MAX_DIM}×${MAX_DIM}`); return; }

    const s = state.slots[slot];
    if (rows !== s.rows || cols !== s.cols) {
      if (!window.confirm(`粘贴的是 ${rows}×${cols}，当前槽位是 ${s.rows}×${s.cols}，要改成 ${rows}×${cols} 吗？`)) return;
      s.rows = rows;
      s.cols = cols;
      $(`.sel-rows[data-slot="${slot}"]`).value = String(rows);
      $(`.sel-cols[data-slot="${slot}"]`).value = String(cols);
    }
    s.cells = emptyCells(rows, cols);
    grid.forEach((row, i) => row.forEach((v, j) => { if (i < rows && j < cols) s.cells[i][j] = v; }));
    s.preset = null;
    renderGrid(slot);
    persistSlots();
    updateDimHint();
    toast(`已粘贴 ${rows}×${cols}`);
  }

  async function pasteOneLine(slot) {
    const text = await readClipboardText();
    if (!text || !text.trim()) {
      toast('剪切板为空，无法粘贴');
      return;
    }

    const s = state.slots[slot];
    const need = s.rows * s.cols;
    const normalized = text.replace(/\r/g, '');
    const allParts = normalized.split(/[\s,，;；]+/).filter(Boolean);
    let parts = allParts.length === need ? allParts : null;

    /* 剪贴板里有多行时，尝试把第一行当作一行输入 */
    if (!parts) {
      const firstLine = normalized.split('\n').map(l => l.trim()).find(Boolean) || '';
      const firstParts = firstLine.split(/[\s,，;；]+/).filter(Boolean);
      if (firstParts.length === need) parts = firstParts;
    }

    if (!parts) {
      toast(`需要 ${need} 个数据（${s.rows}×${s.cols}），剪切板有 ${allParts.length} 个`);
      return;
    }

    const inp = $(`.oneline[data-oneline="${slot}"]`);
    if (!inp) return;
    inp.value = parts.join(' ');
    inp.focus();
    inp.select();
    toast('已粘贴到一行输入');
  }

  /* ---------------- 事件绑定 ---------------- */

  function bindEvents() {
    /* 行列选择 */
    $$('.sel-rows').forEach((sel) => {
      sel.addEventListener('change', () => resizeSlot(sel.dataset.slot, Number(sel.value), state.slots[sel.dataset.slot].cols));
    });
    $$('.sel-cols').forEach((sel) => {
      sel.addEventListener('change', () => resizeSlot(sel.dataset.slot, state.slots[sel.dataset.slot].rows, Number(sel.value)));
    });

    /* 行列加减按钮 */
    $$('.dim-step').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = btn.dataset.slot;
        const s = state.slots[slot];
        if (!s) return;
        const isRows = btn.dataset.dim === 'rows';
        const oldValue = isRows ? s.rows : s.cols;
        const next = Math.max(1, Math.min(MAX_DIM, oldValue + Number(btn.dataset.delta)));
        if (next === oldValue) return;
        if (isRows) resizeSlot(slot, next, s.cols);
        else resizeSlot(slot, s.rows, next);
      });
    });

    /* 槽位按钮 */
    $$('.slot-actions .btn, .slot-actions .btn.mini').forEach((btn) => {
      const slot = btn.dataset.slot;
      if (btn.dataset.transform) {
        btn.addEventListener('click', () => {
          const s = state.slots[slot];
          s.transform = s.transform === btn.dataset.transform ? null : btn.dataset.transform;
          try {
            if (s.transform === 'inverse') M.inverse(readMatrix(slot)); // 提前校验
            updateBadge(slot);
            updateDimHint();
            persistSlots();
          } catch (e) {
            s.transform = null;
            updateBadge(slot);
            showError(e.message);
          }
        });
      } else if (btn.dataset.act === 'insert') {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openInsertMenu(btn, slot);
        });
      } else if (btn.dataset.act === 'paste') {
        btn.addEventListener('click', () => pasteInto(slot));
      } else if (btn.dataset.act === 'clear') {
        btn.addEventListener('click', () => {
          const s = state.slots[slot];
          s.cells = emptyCells(s.rows, s.cols);
          s.transform = null;
          s.preset = null;
          renderGrid(slot);
          persistSlots();
          updateDimHint();
          toast('已清空');
        });
      } else if (btn.dataset.act === 'save') {
        btn.addEventListener('click', () => saveSlotMatrix(slot));
      }
    });

    /* 运算按钮 */
    $$('.op-btn').forEach((btn) => {
      btn.addEventListener('click', () => runOp(btn.dataset.op));
    });

    /* 二次型 */
    $$('[data-qf]').forEach((btn) => {
      btn.addEventListener('click', () => qfRun(btn.dataset.qf));
    });

    /* 特征值 / 特征向量 / 对角化 */
    $$('[data-eigen]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (window.EigenUI) window.EigenUI.run(btn.dataset.eigen);
      });
    });

    /* 乘法顺序 */
    $$('input[name="mulOrder"]').forEach((r) => {
      r.addEventListener('change', () => setMulOrder(r.value));
    });

    /* 矩阵改名 */
    $$('.slot-name').forEach((inp) => {
      const slot = inp.dataset.name;
      const commit = () => {
        const v = inp.value.trim().slice(0, 12) || slot;
        state.names[slot] = v;
        state.settings.names = state.names;
        saveSettings();
        applyNames();
      };
      inp.addEventListener('change', commit);
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); commit(); inp.blur(); }
      });
    });

    /* 一行输入 */
    $$('.oneline').forEach((inp) => {
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          applyOneLine(inp.dataset.oneline, inp.value);
          inp.select();
        }
      });
    });

    $$('.oneline-load').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = btn.dataset.onelineLoad;
        const inp = $(`.oneline[data-oneline="${slot}"]`);
        if (!inp) return;
        applyOneLine(slot, inp.value);
        inp.select();
      });
    });

    $$('.oneline-paste').forEach((btn) => {
      btn.addEventListener('click', () => {
        pasteOneLine(btn.dataset.onelinePaste);
      });
    });

    /* 结果操作 */
    $('#copyBtn').addEventListener('click', copyResult);
    $('#saveBtn').addEventListener('click', saveResultToHistory);

    /* 主题 */
    $('#themeBtn').addEventListener('click', () => {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      if (isOfflineApp()) document.body.classList.add('in-app');
    applyTheme(state.settings.theme);
      saveSettings();
    });

    /* 设置面板 */
    const settingsOverlay = $('#settingsOverlay');
    const openSettings = () => { settingsOverlay.hidden = false; };
    const closeSettings = () => { settingsOverlay.hidden = true; };
    const settingsBtn = $('#settingsBtn');
    if (settingsBtn) settingsBtn.addEventListener('click', openSettings);
    $('#settingsClose').addEventListener('click', closeSettings);
    $('#settingsDone').addEventListener('click', closeSettings);
    settingsOverlay.addEventListener('click', (e) => { if (e.target === settingsOverlay) closeSettings(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !settingsOverlay.hidden) closeSettings();
    });

    $$('input[name="setTheme"]').forEach((r) => {
      r.addEventListener('change', () => {
        state.settings.theme = r.value;
        applyTheme(r.value);
        saveSettings();
      });
    });
    $$('input[name="setInput"]').forEach((r) => {
      r.addEventListener('change', () => {
        state.settings.inputMode = r.value;
        saveSettings();
        applyInputMode();
        toast(r.value === 'oneline' ? '已切换：一行输入' : '已切换：逐格输入');
      });
    });

    /* 精度 */
    $('#precision').addEventListener('change', (e) => {
      state.settings.precision = Number(e.target.value);
      saveSettings();
      if (state.result) showResult(state.result.label, state.result.type === 'matrix' ? { matrix: state.result.data } : { scalar: state.result.data });
      renderHistory();
    });

    /* 插入菜单 */
    $$('#insertMenu button').forEach((b) => {
      b.addEventListener('click', () => {
        insertMatrix(b.dataset.insert);
        closeInsertMenu();
      });
    });
    document.addEventListener('click', (e) => {
      if (!$('#insertMenu').hidden && !e.target.closest('#insertMenu')) closeInsertMenu();
    });
  }

  /* ---------------- 启动 ---------------- */

  function init() {
    $('#appVer').textContent = APP_VERSION;

    /* 新增设置项的默认值（兼容旧数据） */
    if (state.settings.animations === undefined) state.settings.animations = true;
    if (!state.settings.animSpeed) state.settings.animSpeed = 1;
    state.settings.animSpeed = Math.min(5, Math.max(0.1, Math.round(state.settings.animSpeed * 10) / 10));
    if (!state.settings.animMode) state.settings.animMode = 'auto';
    if (!state.settings.inputMode) state.settings.inputMode = 'oneline';

    const sharedTheme = window.SharedTheme ? window.SharedTheme.read() : null;
    if (sharedTheme) state.settings.theme = sharedTheme;

    applyTheme(state.settings.theme);
    applyInputMode();
    renderBuildInfo();
    checkLatestVersion();
    const ckUpdate = $('#checkUpdateBtn');
    if (ckUpdate) ckUpdate.addEventListener('click', () => checkLatestVersion({ manual: true }));
    $('#precision').value = String(state.settings.precision);

    buildDimSelects();
    ['A', 'B'].forEach(renderGrid);

    /* 命名与乘法顺序恢复 */
    const mulRadio = document.querySelector(`input[name="mulOrder"][value="${state.mulOrder}"]`);
    if (mulRadio) mulRadio.checked = true;
    applyNames();

    /* 二次型面板：注入它需要的界面依赖 */
    if (window.QuadFormUI) {
      window.QuadFormUI.init({ $, toast, showError, clearResult, readMatrix, state });
    }
    if (window.EigenUI) {
      window.EigenUI.init({ $, toast, showError, state });
    }

    bindEvents();
    renderHistory();
    updateDimHint();
    clearResult();

    /* 动画 */
    $('#animToggle').checked = state.settings.animations;
    $('#animToggle').addEventListener('change', (e) => {
      state.settings.animations = e.target.checked;
      saveSettings();
    });
    window.Anim.init();
    window.Anim.setSpeed(state.settings.animSpeed);
    $('#animSpeed').value = state.settings.animSpeed;
    $('#animMode').value = state.settings.animMode;
    $('#animMode').dispatchEvent(new Event('change'));
    $('#animSpeed').addEventListener('change', () => {
      state.settings.animSpeed = window.Anim.getSpeed();
      saveSettings();
    });
    $('#animMode').addEventListener('change', (e) => {
      state.settings.animMode = e.target.value;
      saveSettings();
    });

    registerServiceWorker();
    if (window.Feedback) window.Feedback.init();
    if (window.Sync) {
      window.Sync.init({
        onHistory: (items) => {
          state.history = items;
          renderHistory();
        }
      });
    }
  }

  /* 只在 http(s) 下注册 Service Worker（file:// 打开时跳过） */
  /* 发现新版本时，底部弹出提示条 */
  function showUpdateBar() {
    if (document.getElementById('updateBar')) return;
    const bar = document.createElement('div');
    bar.id = 'updateBar';
    bar.className = 'update-bar';
    bar.innerHTML = '发现新版本 <button class="btn primary" id="updateReload">立即更新</button>';
    document.body.appendChild(bar);
    document.getElementById('updateReload').addEventListener('click', async () => {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        for (const r of regs) { if (r.waiting) r.waiting.postMessage({ type: 'SKIP_WAITING' }); }
      } catch (e) { /* 忽略 */ }
      location.reload();
    });
  }

  /* 安全模式：停用 Service Worker。
     旧版离线缓存在部分浏览器上会触发
     RESULT_CODE_KILLED_BAD_MESSAGE（浏览器错误页），
     这里主动注销旧 SW、清掉缓存，保证页面稳定打开。 */
  function registerServiceWorker() {
    /* 只清理矩阵自己的 SW（scope 在 /matrix/ 下），保留门户根作用域的 SW，
       否则从矩阵返回门户时，门户会失去“可安装”状态。 */
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((reg) => {
          if (reg.scope && reg.scope.indexOf('/matrix/') !== -1) reg.unregister();
        });
      }).catch(() => {});
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
