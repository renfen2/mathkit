/**
 * 应用入口：只负责启动主题和线性方程组页面。
 */
(function (HA) {
  'use strict';

  function boot() {
    HA.UI.theme.init();
    HA.UI.SystemPage.init();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.HA = window.HA || {});
