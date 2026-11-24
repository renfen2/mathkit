/**
 * 门户启动：只负责初始化主题。
 */
(function (HA) {
  'use strict';

  function boot() {
    HA.UI.theme.init();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.HA = window.HA || {});
