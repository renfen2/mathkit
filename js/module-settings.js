/**
 * module-settings.js —— 各模块页面的「设置」
 *
 * 目前只有一项：观看本页的新手教程。
 * 放在每个模块顶栏，点齿轮打开面板。
 */
(function () {
  'use strict';

  var PANEL_ID = 'moduleSettingsPanel';

  function pageKey() {
    return document.body && document.body.dataset ? document.body.dataset.tourPage : '';
  }

  function startTour() {
    var key = pageKey();
    var steps = window.TOURS && key ? window.TOURS[key] : null;
    if (!steps || !window.Onboarding) return;
    window.Onboarding.start(steps, key, true);
  }

  function closePanel() {
    var panel = document.getElementById(PANEL_ID);
    if (panel) panel.remove();
  }

  function openPanel(button) {
    closePanel();

    var panel = document.createElement('div');
    panel.id = PANEL_ID;
    panel.className = 'module-settings-panel';
    panel.innerHTML =
      '<h5>设置</h5>' +
      '<button type="button" class="module-settings-item" data-tour-replay>观看本页新手教程</button>';

    document.body.appendChild(panel);

    var rect = button.getBoundingClientRect();
    var width = panel.offsetWidth || 210;
    var left = Math.min(window.innerWidth - width - 12, Math.max(12, rect.right - width));
    panel.style.left = left + 'px';
    panel.style.top = (rect.bottom + 8) + 'px';

    panel.querySelector('[data-tour-replay]').addEventListener('click', function () {
      closePanel();
      startTour();
    });

    setTimeout(function () {
      document.addEventListener('click', onOutside, true);
    }, 0);

    document.addEventListener('keydown', onKey);
  }

  function onOutside(event) {
    var panel = document.getElementById(PANEL_ID);
    if (!panel) return;
    if (!panel.contains(event.target) && event.target.id !== 'moduleSettingsBtn') {
      closePanel();
      document.removeEventListener('click', onOutside, true);
      document.removeEventListener('keydown', onKey);
    }
  }

  function onKey(event) {
    if (event.key === 'Escape') {
      closePanel();
      document.removeEventListener('click', onOutside, true);
      document.removeEventListener('keydown', onKey);
    }
  }

  function boot() {
    var key = pageKey();
    if (!key) return;

    var host = document.querySelector('.topbar-actions') || document.querySelector('.topbar .tools') || document.querySelector('.topnav');
    if (!host) return;
    if (document.getElementById('moduleSettingsBtn')) return;

    var button = document.createElement('button');
    button.id = 'moduleSettingsBtn';
    button.type = 'button';
    button.className = 'module-settings-btn';
    button.title = '设置';
    button.setAttribute('aria-label', '设置');
    button.textContent = '⚙';
    button.addEventListener('click', function (event) {
      event.stopPropagation();
      var existing = document.getElementById(PANEL_ID);
      if (existing) { closePanel(); return; }
      openPanel(button);
    });

    host.appendChild(button);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
