/**
 * 门户视图切换：工具 / 动画演示（方案 C）
 */
(function (HA) {
  'use strict';

  function panels() {
    return Array.prototype.slice.call(document.querySelectorAll('[data-portal-panel]'));
  }

  function show(name, options) {
    const target = name === 'demos' ? 'demos' : 'tools';
    panels().forEach(function (panel) {
      panel.hidden = panel.getAttribute('data-portal-panel') !== target;
    });
    document.querySelectorAll('[data-portal-tab]').forEach(function (tab) {
      const active = tab.getAttribute('data-portal-tab') === target;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    if (options && options.scroll) {
      const nav = document.querySelector('.portal-tabs');
      if (nav) {
        const top = nav.getBoundingClientRect().top + window.scrollY - 72;
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
    }
  }

  function init() {
    document.querySelectorAll('[data-portal-tab]').forEach(function (tab) {
      tab.addEventListener('click', function () {
        show(tab.getAttribute('data-portal-tab'), { scroll: true });
      });
    });
    if (window.location.hash === '#demos') show('demos');
    else show('tools');
  }

  HA.UI = HA.UI || {};
  HA.UI.PortalTabs = { show: show, init: init };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window.HA = window.HA || {});
