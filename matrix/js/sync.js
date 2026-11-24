/* =========================================================
   sync.js —— 云同步（Supabase + 配对码）
   ---------------------------------------------------------
   依赖：core/sync-merge.js、core/storage.js、core/sync-config.js
   对外：
     Sync.init({ onHistory })
     Sync.onLocalChange()       本地历史变化后调用（防抖推送）
     Sync.recordDelete(id)      删除条目时调用（写墓碑）
     Sync.syncNow()             手动同步
     Sync.isPaired()
   ========================================================= */
(function () {
  'use strict';

  const Merge = window.SyncMerge;
  const Storage = window.MatrixStorage;

  const KEY = 'mc.sync.v1';
  const DEBOUNCE_MS = 2000;

  const state = {
    code: '',
    tombstones: [],
    lastSync: 0,
    status: 'idle',       // idle | syncing | ok | error | offline | unconfigured
    error: '',
    busy: false,
    timer: null,
    onHistory: null
  };

  /* ---------------- 存取 ---------------- */

  function load() {
    try {
      const data = window.Data ? window.Data.local.get(KEY) : null;
      if (!data) return;
      state.code = Merge.normalizeCode(data.code || '');
      state.tombstones = Array.isArray(data.tombstones) ? data.tombstones : [];
      state.lastSync = Number(data.lastSync) || 0;
    } catch (e) { /* 忽略损坏数据 */ }
  }

  function save() {
    if (window.Data) {
      window.Data.local.set(KEY, {
        code: state.code,
        tombstones: Merge.trimTombstones(state.tombstones),
        lastSync: state.lastSync
      });
    }
  }

  /* ---------------- 配置 ---------------- */

  function cfg() {
    return window.SyncConfig || { supabaseUrl: '', anonKey: '', table: 'matrix_history' };
  }
  function configured() {
    const c = cfg();
    return !!(c.supabaseUrl && c.anonKey);
  }
  function table() {
    return (cfg().table || 'matrix_history');
  }

  /* ---------------- 网络 ---------------- */

  function api(path, options) {
    const c = cfg();
    const base = String(c.supabaseUrl || '').replace(/\/+$/, '');
    const opts = options || {};
    const headers = Object.assign({
      apikey: c.anonKey,
      Authorization: 'Bearer ' + c.anonKey,
      'Content-Type': 'application/json'
    }, opts.headers || {});

    return fetch(base + '/rest/v1/' + path, Object.assign({}, opts, { headers }))
      .then(async (res) => {
        const text = await res.text();
        if (!res.ok) {
          let msg = 'HTTP ' + res.status;
          try {
            const j = JSON.parse(text);
            if (j && (j.message || j.hint)) msg += '：' + (j.message || j.hint);
          } catch (e) { /* 非 JSON */ }
          throw new Error(msg);
        }
        return text ? JSON.parse(text) : null;
      });
  }

  async function pull() {
    const room = state.code;
    return api(`${table()}?room=eq.${encodeURIComponent(room)}&select=*`);
  }

  async function push(items, tombs) {
    const room = state.code;
    const rows = [];
    items.forEach((it) => rows.push(Merge.rowFromItem(it, room)));
    tombs.forEach((t) => rows.push(Merge.rowFromTomb(t, room)));
    if (!rows.length) return;

    await api(`${table()}?on_conflict=id`, {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows)
    });
  }

  /* ---------------- 同步 ---------------- */

  function setStatus(status, error) {
    state.status = status;
    state.error = error || '';
    render();
  }

  async function syncNow() {
    if (state.busy) return { ok: false, reason: 'busy' };
    if (!state.code) { setStatus('idle'); return { ok: false, reason: 'no-code' }; }
    if (!configured()) { setStatus('unconfigured'); return { ok: false, reason: 'not-configured' }; }
    if (!navigator.onLine) { setStatus('offline'); return { ok: false, reason: 'offline' }; }

    state.busy = true;
    setStatus('syncing');
    try {
      const remote = await pull();
      const local = Storage.loadHistory();
      const merged = Merge.mergeHistory(local, state.tombstones, remote || []);

      state.tombstones = Merge.trimTombstones(merged.tombs);
      if (merged.changed) {
        Storage.saveHistory(merged.items);
        if (state.onHistory) state.onHistory(merged.items);
      }

      await push(merged.items, state.tombstones);
      state.lastSync = Date.now();
      save();
      state.busy = false;
      setStatus('ok');
      return { ok: true, changed: merged.changed };
    } catch (e) {
      state.busy = false;
      setStatus('error', (e && e.message) || '同步失败');
      return { ok: false, reason: 'error', error: e };
    }
  }

  function schedule() {
    if (!state.code || !configured()) return;
    clearTimeout(state.timer);
    state.timer = setTimeout(() => { syncNow().catch(() => {}); }, DEBOUNCE_MS);
  }

  /* ---------------- 对外接口 ---------------- */

  function onLocalChange() { save(); schedule(); }

  function recordDelete(id) {
    if (!id) return;
    state.tombstones.push({ id: String(id), deletedAt: Date.now() });
    state.tombstones = Merge.trimTombstones(state.tombstones);
    save();
    schedule();
  }

  function isPaired() { return !!state.code; }

  function pair(code) {
    const normalized = Merge.normalizeCode(code);
    if (normalized.length < 4) return { ok: false, reason: '配对码太短' };
    state.code = normalized;
    save();
    render();
    syncNow().catch(() => {});
    return { ok: true, code: normalized };
  }

  function unpair() {
    state.code = '';
    clearTimeout(state.timer);
    save();
    setStatus('idle');
    render();
  }

  /* ---------------- 界面 ---------------- */

  function statusText() {
    switch (state.status) {
      case 'syncing': return '同步中…';
      case 'ok': return '已同步' + (state.lastSync ? '（' + new Date(state.lastSync).toLocaleTimeString('zh-CN') + '）' : '');
      case 'error': return '同步失败：' + (state.error || '未知原因');
      case 'offline': return '当前没有网络，联网后会自动重试';
      case 'unconfigured': return '还没配置云同步：请在 core/sync-config.js 里填入 Supabase 信息';
      default: return state.code ? '等待同步' : '未开启云同步';
    }
  }

  function render() {
    const statusEl = document.getElementById('syncStatus');
    if (statusEl) statusEl.textContent = statusText();

    const paired = !!state.code;
    const pairBox = document.getElementById('syncPairBox');
    const activeBox = document.getElementById('syncActiveBox');
    if (pairBox) pairBox.hidden = paired;
    if (activeBox) activeBox.hidden = !paired;

    const codeEl = document.getElementById('syncCodeShown');
    if (codeEl) codeEl.textContent = state.code;

    const cfgWarn = document.getElementById('syncCfgWarn');
    if (cfgWarn) cfgWarn.hidden = configured();

    const btn = document.getElementById('syncNowBtn');
    if (btn) { btn.disabled = state.busy; btn.textContent = state.busy ? '同步中…' : '立即同步'; }
  }

  function bindUI() {
    const openBtn = document.getElementById('syncBtn');
    const overlay = document.getElementById('syncOverlay');
    const closeBtn = document.getElementById('syncClose');
    const cancel = document.getElementById('syncCancel');
    if (!overlay) return;

    const open = () => { overlay.hidden = false; render(); };
    const close = () => { overlay.hidden = true; };

    if (openBtn) openBtn.addEventListener('click', open);
    if (closeBtn) closeBtn.addEventListener('click', close);
    if (cancel) cancel.addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !overlay.hidden) close();
    });

    const genBtn = document.getElementById('syncGenBtn');
    const codeInput = document.getElementById('syncCodeInput');
    if (genBtn && codeInput) {
      genBtn.addEventListener('click', () => {
        codeInput.value = Merge.generatePairCode();
      });
    }

    const bindBtn = document.getElementById('syncBindBtn');
    if (bindBtn && codeInput) {
      bindBtn.addEventListener('click', () => {
        const r = pair(codeInput.value);
        if (!r.ok) {
          const t = document.getElementById('syncStatus');
          if (t) t.textContent = r.reason;
        }
      });
    }

    const unbind = document.getElementById('syncUnbindBtn');
    if (unbind) unbind.addEventListener('click', unpair);

    const nowBtn = document.getElementById('syncNowBtn');
    if (nowBtn) nowBtn.addEventListener('click', () => { syncNow().catch(() => {}); });
  }

  function init(options) {
    const opts = options || {};
    state.onHistory = typeof opts.onHistory === 'function' ? opts.onHistory : null;
    load();
    bindUI();
    render();

    if (state.code && configured()) syncNow().catch(() => {});
    window.addEventListener('online', () => { if (state.code) schedule(); });
  }

  window.Sync = {
    init,
    onLocalChange,
    recordDelete,
    syncNow,
    isPaired,
    pair,
    unpair,
    generatePairCode: () => Merge.generatePairCode(),
    getStatus: () => state.status,
    getCode: () => state.code
  };
})();
