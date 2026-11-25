/**
 * portal.js —— 门户启动（只负责装配）
 *
 * 具体逻辑分别在：
 *   js/data/theme-storage.js   主题持久化（数据层）
 *   js/domain/settings-service.js 设置读写（领域层）
 *   js/ui/theme.js             主题按钮（界面层）
 *   js/ui/portal-tools.js      云同步 / 反馈 / 设置弹窗（界面层）
 */
(function (HA) {
  'use strict';

  function boot() {
    HA.UI.theme.init();
    HA.UI.PortalTools.init();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.HA = window.HA || {});
