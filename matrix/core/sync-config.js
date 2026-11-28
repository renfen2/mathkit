/* =========================================================
   sync-config.js —— 云同步配置
   ---------------------------------------------------------
   同步服务与符号计算服务共用一台 PythonAnywhere 实例：
     GET  /api/sync?room=配对码   拉取
     POST /api/sync              推送
   数据按配对码存成 JSON 文件；配对码即房间密钥，不要公开。
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SyncConfig = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  return {
    endpoint: 'https://renfen123.pythonanywhere.com',
    supabaseUrl: '',
    anonKey: '',
    table: 'matrix_history'
  };
});
