/* =========================================================
   plugins-config.js —— 插件开关（预留接口，默认不启用任何插件）
   ---------------------------------------------------------
   加一个插件：
   1. 把插件文件夹放到 plugins/<id>/
   2. 在下面 enabled 里加上它的 id
   3. plugins/registry.json 里登记 id 和名称
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PluginsConfig = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  return {
    enabled: [],                              // 例如 ['demo']
    registryUrl: 'plugins/registry.json',     // 插件清单
    sandbox: 'allow-scripts',                 // iframe 沙箱（不放开同源）
    themeMessageType: 'matrix-calc:theme'     // 主题消息类型
  };
});
