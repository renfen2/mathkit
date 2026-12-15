/* =========================================================
   nav-history.js —— 返回门户时回到已有历史，不新增门户记录
   ---------------------------------------------------------
   - 门户页标记为返回层级 0
   - 站内链接导航时，把下一层级别记在 sessionStorage
   - 页面加载后把层级写入 history.state，刷新/前进后退仍保留
   - 点击任意指向 portal.html 的链接时：
       有门户历史 -> history.go(-层级)
       没有历史   -> location.replace(门户)，不把当前页压进门户后面
   ========================================================= */
(function (root) {
  'use strict';

  const NEXT_DEPTH_KEY = 'mkNavNextDepth';
  const TRACKED_PAGES = [
    '/portal',
    '/install',
    '/linear/equation',
    '/matrix/app',
    '/matrix/tools',
    '/matrix/install',
    '/analysis/set',
    '/analysis/derivative',
    '/analysis/calc',
    '/tests/tests',
  ];

  let currentDepth = null;

  function canonicalPath(pathname) {
    return String(pathname || '')
      .replace(/\/+$/, '')
      .replace(/\.html$/, '')
      .replace(/\/index$/, '');
  }

  function isTracked(pathname) {
    const path = canonicalPath(pathname);
    return TRACKED_PAGES.some((page) => path === page || path.endsWith(page));
  }

  function isPortal(pathname) {
    return canonicalPath(pathname).endsWith('/portal');
  }

  function readStateDepth() {
    try {
      const state = history.state;
      if (state && Number.isInteger(state.mkDepth) && state.mkDepth >= 0) return state.mkDepth;
    } catch (e) { /* ignore */ }
    return null;
  }

  function writeStateDepth(depth) {
    try {
      const previous = history.state;
      const state = previous && typeof previous === 'object'
        ? Object.assign({}, previous, { mkDepth: depth })
        : { mkDepth: depth };
      history.replaceState(state, document.title, location.href);
    } catch (e) { /* 浏览器禁用 history.state 时退回普通跳转 */ }
  }

  function init() {
    if (!isTracked(location.pathname)) return;

    if (isPortal(location.pathname)) {
      currentDepth = 0;
      writeStateDepth(0);
      try { sessionStorage.removeItem(NEXT_DEPTH_KEY); } catch (e) { /* ignore */ }
    } else {
      let depth = null;
      try {
        const raw = sessionStorage.getItem(NEXT_DEPTH_KEY);
        if (raw !== null) {
          const parsed = Number(raw);
          if (Number.isInteger(parsed) && parsed >= 1) depth = parsed;
          sessionStorage.removeItem(NEXT_DEPTH_KEY);
        }
      } catch (e) { /* ignore */ }

      if (depth === null) depth = readStateDepth();
      currentDepth = depth;
      if (depth !== null) writeStateDepth(depth);
    }

    document.addEventListener('click', onClick);
  }

  function onClick(event) {
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (!link) return;
    const target = link.getAttribute('target');
    if (target && target !== '_self') return;
    if (link.hasAttribute('download')) return;

    let url;
    try {
      url = new URL(link.href, location.href);
    } catch (e) {
      return;
    }
    if (url.origin !== location.origin) return;
    if (!/^https?:$/.test(location.protocol)) return;
    if (!isTracked(url.pathname)) return;

    /* 同一页面的 #hash 或纯查询变化不是新页面，不设置层级 */
    if (canonicalPath(url.pathname) === canonicalPath(location.pathname) && url.search === location.search) return;

    if (isPortal(url.pathname)) {
      event.preventDefault();
      if (currentDepth !== null && currentDepth > 0 && history.length > currentDepth) {
        history.go(-currentDepth);
      } else {
        /* 没有可退回的门户历史：用替换，而不是新增一条 */
        location.replace(url.href);
      }
      return;
    }

    if (currentDepth !== null) {
      try { sessionStorage.setItem(NEXT_DEPTH_KEY, String(currentDepth + 1)); } catch (e) { /* ignore */ }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
