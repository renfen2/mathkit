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

  const PORTAL_VERSION = '6.56';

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

  var updateTimer = null;
  var refreshCountdown = 0;

  function setUpdateHint(text) {
    const hint = $('updateHint');
    if (hint) hint.textContent = text;
  }

  function toast(text) {
    if (window.Layer && window.Layer.toast) window.Layer.toast(text);
  }

  function startAutoRefresh(latest) {
    if (updateTimer) return;

    /* 离线 APK 内部不做页面刷新：内置页面不会变，刷新只会循环 */
    if (location.host === 'appassets.androidplatform.net') {
      setUpdateHint('当前是离线安装包 V' + PORTAL_VERSION + '，新版本请到 mathkit.pages.dev 下载');
      return;
    }

    refreshCountdown = 3;
    const tick = function () {
      if (refreshCountdown <= 0) {
        clearInterval(updateTimer);
        updateTimer = null;
        /* 带时间戳刷新，避免网络缓存拿到旧页面 */
        const clean = location.origin + location.pathname;
        location.replace(clean + '?updated=' + Date.now());
        return;
      }
      setUpdateHint('发现新版本 V' + latest + '，' + refreshCountdown + 's 后自动刷新更新…');
      toast(refreshCountdown + 's 后自动刷新更新');
      refreshCountdown -= 1;
    };

    tick();
    updateTimer = setInterval(tick, 1000);
  }

  function checkUpdate() {
    /* 在 APK 内：交给原生做联网检查并弹更新框 */
    if (window.MathkitApp && window.MathkitApp.checkUpdate
        && location.host === 'appassets.androidplatform.net') {
      window.MathkitUpdateResult = function (status, version) {
        const nativeBtn = $('checkUpdateBtn');
        if (nativeBtn) nativeBtn.disabled = false;
        if (status === 'latest') setUpdateHint('已是最新版本 V' + version);
        else if (status === 'update') setUpdateHint('发现新版本 V' + version + '，请按弹窗提示更新');
        else setUpdateHint('检查失败，请检查网络');
      };

      const nativeBtn = $('checkUpdateBtn');
      if (nativeBtn) nativeBtn.disabled = true;
      setUpdateHint('正在检查 App 更新…');
      try { window.MathkitApp.checkUpdate(); return; } catch (error) { /* 继续走网页检查 */ }
    }

    const btn = $('checkUpdateBtn');
    if (btn) btn.disabled = true;
    if (updateTimer) {
      clearInterval(updateTimer);
      updateTimer = null;
    }
    setUpdateHint('正在检查…');

    fetch('./version.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        const latest = data && data.web ? String(data.web) : '';
        if (!latest) throw new Error('无版本信息');

        if (latest === PORTAL_VERSION) {
          setUpdateHint('已是最新版本 V' + PORTAL_VERSION);
          toast('已是最新版本');
          return;
        }

        /* 有新版本：3 秒倒计时后自动刷新 */
        setUpdateHint('发现新版本 V' + latest + '，准备刷新…');
        startAutoRefresh(latest);
        return;
      })
      .catch(function () {
        setUpdateHint('检查失败，请稍后再试');
      })
      .then(function () {
        if (btn) btn.disabled = false;
      });
  }

  var autoVersionCheck = false;

  /* 打开页面时静默检查一次：缓存里是旧页面就自动刷新 */
  function checkVersionOnLoad() {
    if (autoVersionCheck) return;
    autoVersionCheck = true;

    fetch('./version.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        var latest = data && data.web ? String(data.web) : '';
        if (!latest || latest === PORTAL_VERSION) return;

        /* 等页面和引导稳定后再提示，避免打断首次引导 */
        setTimeout(function () {
          if (window.Onboarding && window.Onboarding.isActive()) return;
          setUpdateHint('发现新版本 V' + latest + '，准备刷新…');
          startAutoRefresh(latest);
        }, 1200);
      })
      .catch(function () { /* 离线时忽略 */ });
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

    /* 新手教程：可以选择看哪个模块的 */
    const body = overlay.querySelector('.fb-body');
    if (body && !$('tourLinks')) {
      const section = document.createElement('div');
      section.className = 'fb-row';
      section.id = 'tourLinks';
      section.innerHTML =
        '<span>新手教程</span>' +
        '<div class="tour-links">' +
          '<a class="btn" href="portal.html?tour=1">门户</a>' +
          '<a class="btn" href="linear/equation.html?tour=1">线性方程组</a>' +
          '<a class="btn" href="matrix/app.html?tour=1">矩阵计算</a>' +
          '<a class="btn" href="analysis/set/index.html?tour=1">集合运算</a>' +
          '<a class="btn" href="analysis/derivative/index.html?tour=1">导数与切线</a>' +
          '<a class="btn" href="analysis/calc/index.html?tour=1#/limit">函数极限</a>' +
          '<a class="btn" href="analysis/calc/index.html?tour=1#/sequence">数列极限</a>' +
          '<a class="btn" href="analysis/calc/index.html?tour=1#/integral">积分</a>' +
          '<a class="btn" href="analysis/calc/index.html?tour=1#/series">Σ / Π</a>' +
        '</div>';
      body.appendChild(section);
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
      document.querySelectorAll('[data-pwa-install], [data-pwa-install-host]').forEach(function (el) { el.hidden = true; });
    }
  }

  function init() {
    markInApp();
    initSettings();
    initFeedbackAndSync();
    registerSW();
    checkVersionOnLoad();
  }

  HA.UI = HA.UI || {};
  HA.UI.PortalTools = Object.freeze({ init });
})(window.HA = window.HA || {});
