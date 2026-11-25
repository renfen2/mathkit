/* =========================================================
   sync-ui.js —— 云同步的界面部分（只碰 DOM）
   ---------------------------------------------------------
   由 sync.js 在初始化时 bind()，并把状态通过 render() 交进来。
   纯界面：不保存状态、不发请求、不了解合并规则。
   ========================================================= */
(function () {
  'use strict';

  function byId(id) { return document.getElementById(id); }

  function statusText(state) {
    switch (state.status) {
      case 'syncing': return '同步中…';
      case 'ok': return '已同步' + (state.lastSync ? '（' + new Date(state.lastSync).toLocaleTimeString('zh-CN') + '）' : '');
      case 'error': return '同步失败：' + (state.error || '未知原因');
      case 'offline': return '当前没有网络，联网后会自动重试';
      case 'unconfigured': return '还没配置云同步：请在 core/sync-config.js 里填入 Supabase 信息';
      default: return state.code ? '等待同步' : '未开启云同步';
    }
  }

  function render(state) {
    const statusEl = byId('syncStatus');
    if (statusEl) statusEl.textContent = statusText(state);

    const paired = !!state.code;

    const pairBox = byId('syncPairBox');
    const activeBox = byId('syncActiveBox');
    if (pairBox) pairBox.hidden = paired;
    if (activeBox) activeBox.hidden = !paired;

    const codeEl = byId('syncCodeShown');
    if (codeEl) codeEl.textContent = state.code;

    const cfgWarn = byId('syncCfgWarn');
    if (cfgWarn) cfgWarn.hidden = !!state.configured;

    const btn = byId('syncNowBtn');
    if (btn) {
      btn.disabled = !!state.busy;
      btn.textContent = state.busy ? '同步中…' : '立即同步';
    }
  }

  function showPairError(reason) {
    const statusEl = byId('syncStatus');
    if (statusEl) statusEl.textContent = reason;
  }

  function bind(handlers) {
    const overlay = byId('syncOverlay');
    if (!overlay) return;

    const open = () => {
      overlay.hidden = false;
      if (handlers.onOpen) handlers.onOpen();
    };
    const close = () => { overlay.hidden = true; };

    const openBtn = byId('syncBtn');
    if (openBtn) openBtn.addEventListener('click', open);
    const closeBtn = byId('syncClose');
    if (closeBtn) closeBtn.addEventListener('click', close);
    const cancel = byId('syncCancel');
    if (cancel) cancel.addEventListener('click', close);
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) close();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !overlay.hidden) close();
    });

    const genBtn = byId('syncGenBtn');
    const codeInput = byId('syncCodeInput');
    if (genBtn && codeInput) {
      genBtn.addEventListener('click', () => {
        codeInput.value = handlers.generatePairCode();
      });
    }

    const bindBtn = byId('syncBindBtn');
    if (bindBtn && codeInput) {
      bindBtn.addEventListener('click', () => {
        const result = handlers.onPair(codeInput.value);
        if (result && !result.ok) showPairError(result.reason);
      });
    }

    const unbind = byId('syncUnbindBtn');
    if (unbind) unbind.addEventListener('click', handlers.onUnpair);

    const nowBtn = byId('syncNowBtn');
    if (nowBtn) nowBtn.addEventListener('click', handlers.onSyncNow);
  }

  window.SyncUI = { render, bind, statusText };
})();
