/* =========================================================
   update-ui.js —— 检查更新 + 下载 + 启动安装器
   ---------------------------------------------------------
   依赖：core/update-check.js、core/update-config.js
   网页：显示进度 → 下载完成后由浏览器保存文件
   桌面版：交给 Electron 主进程下载 → 下载完自动打开安装器
   ========================================================= */
(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);

  let result = null;
  let downloading = false;

  function cfg() {
    return window.UpdateConfig || {
      APP_VERSION: '0.9.0',
      UPDATE_SOURCES: [],
      UPDATE_OPTIONS: { timeoutMs: 3000, strategy: 'first', cacheBust: true }
    };
  }

  function toast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.hidden = true; }, 2600);
  }

  function sourceLabel(source) {
    const type = source && source.type ? source.type : '';
    if (type.indexOf('gitee') === 0) return 'Gitee';
    if (type.indexOf('github') === 0) return 'GitHub';
    return '网页';
  }

  function btn() {
    return $('#updateBtn');
  }

  function showButton(text, disabled) {
    const b = btn();
    if (!b) return;
    b.hidden = false;
    b.textContent = text;
    b.disabled = !!disabled;
  }

  /* ---------------- 检查 ---------------- */

  async function checkNow() {
    /* 只有桌面版检查更新：网页/PWA 由 Service Worker 负责更新，
       且网页直接请求 Gitee 会被跨域拦（没有 CORS 头） */
    if (!isDesktop()) return null;

    let r;
    if (window.desktop && typeof window.desktop.checkUpdate === 'function') {
      r = await window.desktop.checkUpdate();
    } else if (window.UpdateCheck) {
      r = await window.UpdateCheck.checkForUpdate({
        currentVersion: cfg().APP_VERSION,
        sources: cfg().UPDATE_SOURCES,
        timeoutMs: cfg().UPDATE_OPTIONS.timeoutMs,
        strategy: cfg().UPDATE_OPTIONS.strategy,
        cacheBust: cfg().UPDATE_OPTIONS.cacheBust
      });
    } else {
      return null;
    }

    result = r;

    if (r.status === 'update') {
      showButton(`可以更新 v${r.remoteVersion} · ${sourceLabel(r.source)}`, false);
      toast(`发现新版本 v${r.remoteVersion}`);
    }
    return r;
  }

  /* ---------------- 下载 ---------------- */

  function isDesktop() {
    return !!(window.desktop && typeof window.desktop.startUpdate === 'function');
  }

  async function downloadInBrowser(url, onProgress) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);

    const total = Number(res.headers.get('content-length')) || 0;
    const reader = res.body.getReader();
    const chunks = [];
    let received = 0;

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      if (total) onProgress(Math.min(99, Math.round(received / total * 100)));
    }

    const blob = new Blob(chunks, { type: 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '矩阵计算器-安装包.exe';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 15000);
  }

  async function startUpdate() {
    if (downloading || !result) return;
    const conf = cfg();

    const url = result.downloadUrl;
    if (!url) {
      toast('这个版本还没配置下载地址（version.json 的 downloadUrl）');
      return;
    }
    if (window.UpdateCheck && !window.UpdateCheck.isSafeDownloadUrl(url)) {
      toast('下载地址不是 http/https，已忽略');
      return;
    }

    downloading = true;
    const label = sourceLabel(result.source);
    showButton(`下载更新 0% · ${label}`, true);

    try {
      if (isDesktop()) {
        toast('开始下载，完成后将自动打开安装器');
        window.desktop.onUpdateProgress((data) => {
          if (data && typeof data.percent === 'number') {
            showButton(`下载更新 ${data.percent}% · ${label}`, true);
          }
        });
        await window.desktop.startUpdate(url);
        showButton(`下载完成，正在打开安装器… · ${label}`, true);
      } else {
        toast('开始下载更新');
        await downloadInBrowser(url, (p) => showButton(`下载更新 ${p}% · ${label}`, true));
        showButton(`已下载 · ${label}`, true);
        toast('下载完成，请双击安装包安装');
      }
    } catch (e) {
      showButton(`更新失败 · ${label}`, false);
      toast('下载失败：' + ((e && e.message) || '请稍后再试'));
    } finally {
      downloading = false;
      void conf;
    }
  }

  function init() {
    const b = btn();
    if (!b) return;
    b.addEventListener('click', () => {
      if (b.textContent.indexOf('可以更新') === 0) startUpdate();
      else if (b.textContent.indexOf('更新失败') === 0) checkNow().catch(() => {});
    });

    /* 启动后静默检查（仅桌面版），失败不打扰 */
    if (isDesktop() && window.desktop) {
      setTimeout(() => { checkNow().catch(() => {}); }, 600);
    }
  }

  window.UpdateUI = { init, checkNow, startUpdate };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
