/* =========================================================
   update-config.js —— 更新源配置（Gitee）
   浏览器：<script src="core/update-config.js"> → window.UpdateConfig
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.UpdateConfig = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  return {
    /* 当前内置版本号：每次发布新版本要改这里（以及 package.json 的 version） */
    APP_VERSION: '0.9.0',

    /* 更新源：按顺序尝试，第一个成功的就用 */
    UPDATE_SOURCES: [
      {
        type: 'gitee-raw',
        owner: 'dang-shiwen',
        repo: 'hanglieshi',
        branch: 'master',
        file: 'version.json'
      }
    ],

    UPDATE_OPTIONS: {
      timeoutMs: 3000,
      strategy: 'first',
      cacheBust: true
    }
  };
});
