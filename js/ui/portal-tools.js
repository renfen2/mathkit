/**
 * portal-tools.js —— 门户顶栏工具（界面层）
 *
 * 负责：设置弹窗、主题单选、默认输入方式、版本信息、检查更新、
 * 云同步与反馈的初始化、Service Worker 注册。
 *
 * 依赖方向：界面层 → HA.Domain.Settings（领域层）→ window.Data（数据层）
 * 不再直接读写 localStorage / Data。
 */
(function (HA) {
  'use strict';

  const PORTAL_VERSION = '6.6';

  function $(id) { return document.getElementById(id); }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    const secure = location.protocol === 'https:'
      || location.hostname === 'localhost'
      || location.hostname === '127.0.0.1';
    if (!secure) return;

    navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () {
      /* 注册失败不影响使用，安装按钮会退化为图文引导 */
    });
  }

  function currentTheme() {
    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  }

  function renderBuildInfo() {
    const el = $('buildInfo');
    if (!el) return;

    el.textContent = 'Mathkit V' + PORTAL_VERSION + ' · 正在读取矩阵模块版本…';

    fetch('./version.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        const matrixBuild = data && data.matrix ? data.matrix : '未获取';
        el.textContent = 'Mathkit V' + PORTAL_VERSION + ' · 矩阵模块 ' + matrixBuild;
      })
      .catch(function () {
        el.textContent = 'Mathkit V' + PORTAL_VERSION + ' · 矩阵模块版本未获取';
      });
  }

  function syncSettingsUI() {
    const theme = currentTheme();
    document.querySelectorAll('input[name="setTheme"]').forEach(function (radio) {
      radio.checked = radio.value === theme;
    });

    renderBuildInfo();
  }

  function checkUpdate() {
    const hint = $('updateHint');
    const btn = $('checkUpdateBtn');
    if (hint) hint.textContent = '正在检查…';
    if (btn) btn.disabled = true;

    fetch('./version.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        const latest = data && data.web ? String(data.web) : '';
        if (!latest) throw new Error('无版本信息');
        if (hint) {
          hint.textContent = latest === PORTAL_VERSION
            ? '已是最新版本 V' + PORTAL_VERSION
            : '发现新版本 V' + latest + '，刷新页面即可更新';
        }
      })
      .catch(function () {
        if (hint) hint.textContent = '检查失败，请稍后再试';
      })
      .then(function () {
        if (btn) btn.disabled = false;
      });
  }

  function initSettings() {
    const overlay = $('settingsOverlay');
    if (!overlay) return;

    function open() {
      overlay.hidden = false;
      syncSettingsUI();

      if (window.Onboarding && !window.Onboarding.hasSeen('portal-settings') && !window.Onboarding.isActive()) {
        setTimeout(function () {
          var steps = window.TOURS && window.TOURS['portal-settings'];
          if (steps) window.Onboarding.startOnce(steps, 'portal-settings');
        }, 240);
      }
    }
    function close() { overlay.hidden = true; }

    const openBtn = $('settingsBtn');
    if (openBtn) openBtn.addEventListener('click', open);
    const closeBtn = $('settingsClose');
    if (closeBtn) closeBtn.addEventListener('click', close);
    const doneBtn = $('settingsDone');
    if (doneBtn) doneBtn.addEventListener('click', close);

    overlay.addEventListener('click', function (event) {
      if (event.target === overlay) close();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !overlay.hidden) close();
    });

    document.querySelectorAll('input[name="setTheme"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        if (!radio.checked) return;
        HA.UI.theme.apply(radio.value, true);
      });
    });

    const updateBtn = $('checkUpdateBtn');
    if (updateBtn) updateBtn.addEventListener('click', checkUpdate);

    const foot = overlay.querySelector('.fb-foot');
    if (foot && !$('replayTourBtn')) {
      const replay = document.createElement('button');
      replay.className = 'btn';
      replay.id = 'replayTourBtn';
      replay.type = 'button';
      replay.textContent = '重看新手引导';
      replay.style.marginRight = 'auto';
      replay.addEventListener('click', function () {
        if (window.Onboarding) window.Onboarding.resetAll();
        location.reload();
      });
      foot.insertBefore(replay, foot.firstChild);
    }
  }

  function initFeedbackAndSync() {
    if (window.Feedback) window.Feedback.init();
    if (window.Sync) {
      try {
        window.Sync.init({ onHistory: function () {} });
      } catch (error) { /* 同步不可用不影响门户 */ }
    }
  }

  /* 在打包好的 APK 里打开时（WebView 本地资源），不需要再「安装到桌面」 */
  function markInApp() {
    if (location.host === 'appassets.androidplatform.net') {
      document.documentElement.dataset.app = 'installed';
      document.querySelectorAll('[data-pwa-install]').forEach(function (el) { el.hidden = true; });
    }
  }

  function init() {
    markInApp();
    initSettings();
    initFeedbackAndSync();
    registerSW();
  }

  HA.UI = HA.UI || {};
  HA.UI.PortalTools = Object.freeze({ init });
})(window.HA = window.HA || {});
