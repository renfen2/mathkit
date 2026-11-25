/**
 * 门户启动：主题 + 顶栏三个工具（云同步 / 反馈 / 设置）
 *
 * 云同步、反馈的界面绑定分别由 matrix/js/sync.js、matrix/js/feedback.js 自行完成；
 * 这里只负责：设置弹窗、主题单选、输入方式、版本信息与检查更新。
 */
(function (HA) {
  'use strict';

  var PORTAL_VERSION = '6.1';

  function $(id) { return document.getElementById(id); }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    var secure = location.protocol === 'https:'
      || location.hostname === 'localhost'
      || location.hostname === '127.0.0.1';
    if (!secure) return;

    navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () {
      /* 注册失败不影响使用，安装按钮会退化为图文引导 */
    });
  }

  function boot() {
    HA.UI.theme.init();
    initSettings();
    initFeedbackAndSync();
    registerSW();
  }

  /* ---------------- 设置 ---------------- */

  function loadMatrixSettings() {
    try {
      if (window.Data && window.Data.settings) return window.Data.settings.load();
    } catch (error) { /* 忽略 */ }
    return { theme: 'dark', inputMode: 'oneline' };
  }

  function saveMatrixSettings(settings) {
    try {
      if (window.Data && window.Data.settings) window.Data.settings.save(settings);
    } catch (error) { /* 忽略 */ }
  }

  function currentTheme() {
    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  }

  function syncSettingsUI() {
    var settings = loadMatrixSettings();

    var theme = currentTheme();
    document.querySelectorAll('input[name="setTheme"]').forEach(function (radio) {
      radio.checked = radio.value === theme;
    });

    var mode = settings.inputMode || 'oneline';
    document.querySelectorAll('input[name="setInput"]').forEach(function (radio) {
      radio.checked = radio.value === mode;
    });

    renderBuildInfo(settings);
  }

  function renderBuildInfo() {
    var el = $('buildInfo');
    if (!el) return;

    el.textContent = 'Mathkit V' + PORTAL_VERSION + ' · 正在读取矩阵模块版本…';

    fetch('./version.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        var matrixBuild = data && data.matrix ? data.matrix : '未获取';
        el.textContent = 'Mathkit V' + PORTAL_VERSION + ' · 矩阵模块 ' + matrixBuild;
      })
      .catch(function () {
        el.textContent = 'Mathkit V' + PORTAL_VERSION + ' · 矩阵模块版本未获取';
      });
  }

  function checkUpdate() {
    var hint = $('updateHint');
    var btn = $('checkUpdateBtn');
    if (hint) hint.textContent = '正在检查…';
    if (btn) btn.disabled = true;

    fetch('./version.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        var latest = data && data.web ? String(data.web) : '';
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
    var overlay = $('settingsOverlay');
    if (!overlay) return;

    function open() {
      overlay.hidden = false;
      syncSettingsUI();
    }
    function close() { overlay.hidden = true; }

    var openBtn = $('settingsBtn');
    if (openBtn) openBtn.addEventListener('click', open);
    var closeBtn = $('settingsClose');
    if (closeBtn) closeBtn.addEventListener('click', close);
    var doneBtn = $('settingsDone');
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

    document.querySelectorAll('input[name="setInput"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        if (!radio.checked) return;
        var settings = loadMatrixSettings();
        settings.inputMode = radio.value;
        saveMatrixSettings(settings);
      });
    });

    var updateBtn = $('checkUpdateBtn');
    if (updateBtn) updateBtn.addEventListener('click', checkUpdate);
  }

  /* ---------------- 反馈 / 云同步 ---------------- */

  function initFeedbackAndSync() {
    if (window.Feedback) window.Feedback.init();
    if (window.Sync) {
      try {
        window.Sync.init({ onHistory: function () {} });
      } catch (error) { /* 同步不可用不影响门户 */ }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.HA = window.HA || {});
