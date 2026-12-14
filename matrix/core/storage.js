/* =========================================================
   storage.js —— 本地存储（localStorage 封装，带版本号）
   浏览器：<script src="core/storage.js"> → window.MatrixStorage
   Node：  const MatrixStorage = require('./core/storage.js')（测试用，无 localStorage 时降级为内存）
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MatrixStorage = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SCHEMA_VERSION = 1;

  const KEYS = {
    settings: 'mc.settings.v1',
    history: 'mc.history.v1',
    slots: 'mc.slots.v1'
  };

  /* 没有 localStorage 时（Node 测试）退化为内存 */
  const memory = {};
  function getStore() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
    } catch (e) { /* file:// 下某些浏览器会抛错 */ }
    return {
      getItem: (k) => (k in memory ? memory[k] : null),
      setItem: (k, v) => { memory[k] = String(v); },
      removeItem: (k) => { delete memory[k]; }
    };
  }

  function read(key, fallback) {
    try {
      const raw = getStore().getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.__v !== undefined && parsed.__v !== SCHEMA_VERSION) {
        return fallback; // 版本不匹配：先丢弃，后续可写迁移
      }
      return parsed && parsed.data !== undefined ? parsed.data : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function write(key, data) {
    try {
      getStore().setItem(key, JSON.stringify({ __v: SCHEMA_VERSION, data }));
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------------- 设置 ---------------- */

  const DEFAULT_SETTINGS = { theme: 'dark', precision: 4 };

  function loadSettings() {
    const s = read(KEYS.settings, null);
    return Object.assign({}, DEFAULT_SETTINGS, s && typeof s === 'object' ? s : {});
  }
  function saveSettings(settings) {
    return write(KEYS.settings, settings);
  }

  /* ---------------- 历史矩阵 ---------------- */

  const HISTORY_MAX = 10;

  function validMatrixData(data, rows, cols) {
    if (!Array.isArray(data) || data.length !== rows) return false;
    return data.every(r => Array.isArray(r) && r.length === cols &&
      r.every(v => (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.trim() !== '')));
  }

  function loadHistory() {
    const list = read(KEYS.history, []);
    if (!Array.isArray(list)) return [];
    return list.filter(it =>
      it && typeof it === 'object' &&
      typeof it.id === 'string' &&
      typeof it.name === 'string' &&
      Number.isInteger(it.rows) && Number.isInteger(it.cols) &&
      validMatrixData(it.data, it.rows, it.cols)
    ).slice(0, HISTORY_MAX);
  }

  function saveHistory(list) {
    return write(KEYS.history, list.slice(0, HISTORY_MAX));
  }

  function sameMatrix(a, b) {
    if (!a || !b || a.length !== b.length || a[0].length !== b[0].length) return false;
    for (let i = 0; i < a.length; i++) {
      for (let j = 0; j < a[0].length; j++) {
        if (a[i][j] !== b[i][j]) return false;
      }
    }
    return true;
  }

  /** 生成下一个默认名 C1、C2… */
  function nextName(list) {
    let max = 0;
    list.forEach(it => {
      const m = /^C(\d+)$/.exec(it.name);
      if (m) max = Math.max(max, Number(m[1]));
    });
    return 'C' + (max + 1);
  }

  /** 加入一个矩阵；已存在则提到最前，超出数量淘汰最久未用 */
  function pushHistory(list, data, name) {
    const rows = data.length, cols = data[0].length;
    const exist = list.find(it => it.rows === rows && it.cols === cols && sameMatrix(it.data, data));
    let next;
    if (exist) {
      next = [exist].concat(list.filter(it => it !== exist));
    } else {
      next = [{
        id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        name: name || nextName(list),
        rows, cols,
        data: data.map(r => r.slice()),
        updatedAt: Date.now()
      }].concat(list);
    }
    return next.slice(0, HISTORY_MAX);
  }

  function renameHistory(list, id, newName) {
    const name = String(newName || '').trim();
    if (!name) return list;
    return list.map(it => it.id === id ? Object.assign({}, it, { name }) : it);
  }

  function removeHistory(list, id) {
    return list.filter(it => it.id !== id);
  }

  /* ---------------- A / B 两个槽 ---------------- */

  function loadSlots() {
    const s = read(KEYS.slots, null);
    if (!s || !s.A || !s.B) return null;
    const ok = (m) => m && Number.isInteger(m.rows) && Number.isInteger(m.cols) &&
      m.cells && Array.isArray(m.cells) && m.cells.length === m.rows &&
      m.cells.every(r => Array.isArray(r) && r.length === m.cols);
    return ok(s.A) && ok(s.B) ? s : null;
  }
  function saveSlots(slots) {
    return write(KEYS.slots, slots);
  }

  return {
    SCHEMA_VERSION,
    KEYS,
    HISTORY_MAX,
    DEFAULT_SETTINGS,
    loadSettings,
    saveSettings,
    loadHistory,
    saveHistory,
    pushHistory,
    renameHistory,
    removeHistory,
    nextName,
    loadSlots,
    saveSlots,
    sameMatrix
  };
});
