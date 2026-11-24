/* =========================================================
   ethics.js —— 使用提醒（防止把工具当写作业的替代）
   ---------------------------------------------------------
   规则：某个功能第 4 次使用时弹一次提醒；
        同一功能 12 小时内不重复弹；点「不再提示」后该功能永久不弹。
   ========================================================= */
(function () {
  'use strict';

  const KEY = 'mc.usage.v1';
  const THRESHOLD = 3;               /* 超过 3 次（第 4 次起）触发 */
  const COOLDOWN = 12 * 3600 * 1000; /* 12 小时内不重复 */
  const TEXT = '本网站助力理解概念和验算，请不要拿来写作业。';

  let state = load();
  let current = null;

  function load() {
    try {
      const d = window.Data ? window.Data.local.get(KEY) : null;
      if (d) {
        return {
          counts: d.counts || {},
          dismissed: d.dismissed || {},
          shownAt: d.shownAt || {}
        };
      }
    } catch (e) { /* 忽略 */ }
    return { counts: {}, dismissed: {}, shownAt: {} };
  }

  function save() {
    if (window.Data) window.Data.local.set(KEY, state);
  }

  function $ (s) { return document.querySelector(s); }

  function open() {
    const overlay = $('#ethicsOverlay');
    if (!overlay) return;
    const label = $('#ethicsFeature');
    if (label) label.textContent = current ? '（' + current + '）' : '';
    overlay.hidden = false;
  }

  function close() {
    const overlay = $('#ethicsOverlay');
    if (overlay) overlay.hidden = true;
    current = null;
  }

  function show(feature) {
    current = feature;
    state.shownAt[feature] = Date.now();
    save();
    open();
  }

  function dismiss(feature) {
    if (!feature) return;
    state.dismissed[feature] = true;
    save();
  }

  /** 记录一次使用；feature 传功能名（如 mul、det、quadform） */
  function bump(feature) {
    const f = String(feature || 'unknown');
    state.counts[f] = (state.counts[f] || 0) + 1;
    save();

    if (state.counts[f] <= THRESHOLD) return;
    if (state.dismissed[f]) return;

    const last = state.shownAt[f] || 0;
    if (Date.now() - last < COOLDOWN) return;

    show(f);
  }

  function init() {
    const overlay = $('#ethicsOverlay');
    if (!overlay) return;

    $('#ethicsOk').addEventListener('click', close);
    $('#ethicsMute').addEventListener('click', () => { dismiss(current); close(); });
    $('#ethicsClose').addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !overlay.hidden) close();
    });
  }

  window.Ethics = {
    init,
    bump,
    getCount: (f) => state.counts[f] || 0,
    TEXT
  };
})();
