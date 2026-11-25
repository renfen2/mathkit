/* =========================================================
   sw.js —— 门户 Service Worker（只为“可安装”，不缓存任何内容）
   ---------------------------------------------------------
   历史教训：矩阵模块曾用 SW 预缓存页面，Cloudflare 的 308 重定向
   与缓存响应组合会触发 RESULT_CODE_KILLED_BAD_MESSAGE。
   所以这里的策略是：只接管导航请求并交给网络，完全不写 cache。
   ========================================================= */
'use strict';

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function () {
  /* 不调用 respondWith：请求按浏览器默认行为走网络，不缓存、不拦截。 */
});
