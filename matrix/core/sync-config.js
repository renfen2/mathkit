/* =========================================================
   sync-config.js —— 云同步配置（Supabase）
   ---------------------------------------------------------
   已配置：项目 matrix-calc（首尔节点 ap-northeast-2）
   URL 与 anon public key 都是公开给浏览器用的，不是密钥；
   数据安全靠「配对码 + RLS 策略」。
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SyncConfig = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  return {
    supabaseUrl: 'https://itqxskydbhaztrefiwwi.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml0cXhza3lkYmhhenRyZWZpd3dpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM4NTgyMDQsImV4cCI6MjEwOTQzNDIwNH0.P84LHIrv0Ag2dBHTGfY4zjEwnWKaKY37b1_1iLHclY0',
    table: 'matrix_history'
  };
});
