/* =========================================================
   sync-config.js —— 云同步配置
   ---------------------------------------------------------
   2026-11-25：原 Supabase 项目（itqxskydbhaztrefiwwi）已失效，
   域名无法解析，因此暂时置空；置空后界面会提示改用「导出/导入同步文件」。

   如果以后新建了 Supabase 项目：
     1. 建表 matrix_history（字段见 云同步说明.md）
     2. 把 Project URL 与 anon public key 填回下面
     3. anon key 是公开给浏览器用的，不是密钥；安全靠配对码 + RLS
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SyncConfig = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  return {
    supabaseUrl: '',
    anonKey: '',
    table: 'matrix_history'
  };
});
