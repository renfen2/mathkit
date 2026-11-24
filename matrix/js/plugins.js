/* =========================================================
   plugins.js —— 插件加载器（预留接口，默认不启用）
   ---------------------------------------------------------
   插件是一个独立网页：plugins/<id>/index.html
   用 iframe 沙箱加载，通过 postMessage 与主程序通信。
   对外：window.MatrixPlugins.list() / open(id) / close() / setTheme(theme)
   ========================================================= */
(function () {
  'use strict';

  function cfg() {
    return window.PluginsConfig || {
      enabled: [],
      registryUrl: 'plugins/registry.json',
      sandbox: 'allow-scripts',
      themeMessageType: 'matrix-calc:theme'
    };
  }

  let registry = null;
  let overlay = null;
  let frame = null;
  let currentId = null;

  async function loadRegistry() {
    if (registry) return registry;
    try {
      const res = await fetch(cfg().registryUrl, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      registry = Array.isArray(data && data.plugins) ? data.plugins : [];
    } catch (e) {
      registry = [];
    }
    return registry;
  }

  async function list() {
    const all = await loadRegistry();
    const enabled = Array.isArray(cfg().enabled) ? cfg().enabled : [];
    return all.filter(p => p && p.id && enabled.indexOf(p.id) >= 0);
  }

  function theme() {
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }

  function ensureOverlay() {
    if (overlay) return overlay;

    overlay = document.createElement('div');
    overlay.className = 'fb-overlay';
    overlay.hidden = true;

    const panel = document.createElement('div');
    panel.className = 'fb-panel';
    panel.style.width = 'min(880px, 100%)';
    panel.style.height = 'min(640px, 90vh)';

    const head = document.createElement('div');
    head.className = 'fb-head';
    const title = document.createElement('b');
    title.textContent = '插件';
    const closeBtn = document.createElement('button');
    closeBtn.className = 'icon-btn';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', close);
    head.appendChild(title);
    head.appendChild(closeBtn);

    frame = document.createElement('iframe');
    frame.setAttribute('sandbox', cfg().sandbox || 'allow-scripts');
    frame.style.border = '0';
    frame.style.flex = '1';
    frame.style.width = '100%';
    frame.style.background = 'transparent';

    panel.appendChild(head);
    panel.appendChild(frame);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlay && !overlay.hidden) close();
    });

    return overlay;
  }

  function postInit() {
    if (!frame || !frame.contentWindow) return;
    const type = cfg().themeMessageType || 'matrix-calc:theme';
    frame.contentWindow.postMessage({ type, theme: theme() }, '*');
    frame.contentWindow.postMessage({
      type: 'matrix-calc:init',
      theme: theme(),
      locale: 'zh-CN',
      apiVersion: 1
    }, '*');
  }

  async function open(id) {
    const items = await list();
    const plugin = items.find(p => p.id === id);
    if (!plugin) throw new Error('插件未启用或不存在：' + id);

    ensureOverlay();
    currentId = id;
    frame.src = 'plugins/' + id + '/index.html';
    frame.addEventListener('load', postInit, { once: true });
    overlay.hidden = false;
    return plugin;
  }

  function close() {
    if (overlay) overlay.hidden = true;
    currentId = null;
  }

  function setTheme(next) {
    if (currentId) postInit();
    void next;
  }

  window.MatrixPlugins = {
    list,
    open,
    close,
    setTheme,
    get current() { return currentId; }
  };
})();
