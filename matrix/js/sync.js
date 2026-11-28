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
    return window.SyncConfig || { endpoint: '', supabaseUrl: '', anonKey: '', table: 'matrix_history' };
  }
  function endpoint() {
    return String(cfg().endpoint || '').replace(/\/+$/, '');
  }
  function configured() {
    const c = cfg();
    return !!(endpoint() || (c.supabaseUrl && c.anonKey));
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
    if (endpoint()) {
      const res = await fetch(endpoint() + '/api/sync?room=' + encodeURIComponent(room), { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) {
        throw new Error((data && data.error) || ('HTTP ' + res.status));
      }
      return data.rows || [];
    }
    return api(`${table()}?room=eq.${encodeURIComponent(room)}&select=*`);
  }

  async function push(items, tombs) {
    const room = state.code;
    const rows = [];
    items.forEach((it) => rows.push(Merge.rowFromItem(it, room)));
    tombs.forEach((t) => rows.push(Merge.rowFromTomb(t, room)));
    if (!rows.length) return;

    if (endpoint()) {
      const res = await fetch(endpoint() + '/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room, rows })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) {
        throw new Error((data && data.error) || ('HTTP ' + res.status));
      }
      return;
    }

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

  /* ---------------- 文件导入 / 导出（无后端时用） ---------------- */

  function exportPackage() {
    return JSON.stringify({
      app: 'mathkit',
      version: 1,
      exportedAt: new Date().toISOString(),
      items: Storage.loadHistory(),
      tombstones: Merge.trimTombstones(state.tombstones),
    }, null, 2);
  }

  function importPackage(text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error('不是有效的同步文件');
    }
    if (!data || !Array.isArray(data.items)) throw new Error('同步文件里没有历史记录');

    const rows = data.items.map((it, index) => Merge.rowFromItem(it, 'import-' + index));
    const tombs = Array.isArray(data.tombstones) ? data.tombstones : [];
    const local = Storage.loadHistory();
    const merged = Merge.mergeHistory(local, state.tombstones.concat(tombs), rows);

    state.tombstones = Merge.trimTombstones(merged.tombs);
    if (merged.changed) {
      Storage.saveHistory(merged.items);
      if (state.onHistory) state.onHistory(merged.items);
    }
    state.lastSync = Date.now();
    save();
    setStatus('ok');
    return { ok: true, added: merged.items.length - local.length };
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

  /* ---------------- 界面（委托 sync-ui.js） ---------------- */

  function snapshot() {
    return {
      code: state.code,
      busy: state.busy,
      status: state.status,
      lastSync: state.lastSync,
      error: state.error,
      configured: configured(),
    };
  }

  function render() {
    if (window.SyncUI) window.SyncUI.render(snapshot());
  }

  function bindUI() {
    /* 文件导入 / 导出（不依赖后端） */
    const exportBtn = document.getElementById('syncExportBtn');
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        const blob = new Blob([exportPackage()], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        a.href = url;
        a.download = 'mathkit-history-' + stamp + '.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      });
    }

    const importInput = document.getElementById('syncImportInput');
    if (importInput) {
      importInput.addEventListener('change', function () {
        const file = importInput.files && importInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () {
          try {
            const result = importPackage(String(reader.result || ''));
            alert('导入完成，共 ' + result.added + ' 条新记录');
          } catch (error) {
            alert('导入失败：' + ((error && error.message) || '文件无法读取'));
          }
          importInput.value = '';
        };
        reader.readAsText(file);
      });
    }

    if (!window.SyncUI) return;
    window.SyncUI.bind({
      generatePairCode: () => Merge.generatePairCode(),
      onPair: (code) => pair(code),
      onUnpair: () => unpair(),
      onSyncNow: () => { syncNow().catch(() => {}); },
      onOpen: () => render(),
    });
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
    getCode: () => state.code,
    exportPackage,
    importPackage
  };
})();
