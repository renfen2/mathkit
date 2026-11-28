/**
 * install-page.js —— 全平台安装引导页的交互
 *
 * 职责：
 *   - 按当前设备/浏览器高亮对应的安装步骤；
 *   - 支持一键安装时显示按钮（beforeinstallprompt 可用时）；
 *   - 「复制网址」。
 */
(function () {
  'use strict';

  var UA = navigator.userAgent || '';
  var isIOS = /iPhone|iPad|iPod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(UA);
  /* 纯血鸿蒙：UA 含 OpenHarmony / ArkWeb，且不带 Android */
  var isHarmonyNext = /OpenHarmony|ArkWeb/i.test(UA) && !/Android/i.test(UA);
  var isWeChat = /MicroMessenger/i.test(UA);
  var isQQ = /\bQQ\/|QQBrowser/i.test(UA);  // QQ/微信内置、QQ 浏览器
  /* 国产浏览器 UA 里常带 Chrome 字样（小米/华为/夸克等），先单独识别 */
  var isChineseBrowser = /XiaoMi|MiuiBrowser|HuaweiBrowser|HeyTapBrowser|VivoBrowser|UCBrowser|Quark|QQBrowser|MQQBrowser|QBWebView|Baidu|baidubrowser|360SE|360EE|QihooBrowser|Sogou|MetaSr/i.test(UA);
  var isChrome = /Chrome\//i.test(UA) && !/Edg\//i.test(UA) && !isChineseBrowser;
  var isEdge = /Edg\//i.test(UA);

  function mark(id) {
    var el = document.getElementById(id);
    if (el) el.classList.add('is-active');
  }

  function highlight() {
    if (isHarmonyNext) { mark('card-harmony'); return; }
    if (isWeChat || isQQ) { mark('card-wechat'); return; }
    if (isIOS) { mark('card-ios'); return; }
    if (isAndroid) {
      if (isChineseBrowser || (!isChrome && !isEdge)) mark('card-cn');
      else mark('card-android');
      return;
    }
    mark('card-desktop');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        var ok = document.execCommand('copy');
        area.remove();
        if (ok) resolve(); else reject(new Error('copy failed'));
      } catch (error) { reject(error); }
    });
  }

  function refreshApkSize() {
    var link = document.getElementById('apkDownloadLink');
    if (!link || !window.fetch) return;

    fetch('version.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        var bytes = data && Number(data.apkSize);
        if (!bytes) return;
        link.textContent = '下载安卓安装包（' + (bytes / 1048576).toFixed(2) + ' MB）';
      })
      .catch(function () { /* 保持回退值 */ });
  }

  function boot() {
    refreshApkSize();
    /* 已经在 APK 里打开时，不需要再显示「下载安装包」卡片 */
    if (location.host === 'appassets.androidplatform.net') {
      var apkCard = document.getElementById('card-apk');
      if (apkCard) apkCard.remove();
    }

    highlight();

    var urlInput = document.getElementById('site-url');
    var copyBtn = document.getElementById('copy-url');
    if (urlInput) urlInput.value = location.origin + '/portal.html';

    if (copyBtn && urlInput) {
      copyBtn.addEventListener('click', function () {
        copyText(urlInput.value).then(function () {
          copyBtn.textContent = '已复制 ✓';
          setTimeout(function () { copyBtn.textContent = '复制网址'; }, 1800);
        }).catch(function () {
          urlInput.select();
          copyBtn.textContent = '请长按复制';
        });
      });
    }

    /* 支持一键安装时才显示按钮（Chrome / Edge 满足条件时） */
    var oneTap = document.getElementById('one-tap');
    if (oneTap && window.PWAInstall) {
      if (window.PWAInstall.canPrompt()) oneTap.hidden = false;
      oneTap.addEventListener('click', function () {
        if (window.PWAInstall.canPrompt()) {
          window.PWAInstall.install();
        } else {
          oneTap.hidden = true;
        }
      });
      window.addEventListener('beforeinstallprompt', function () { oneTap.hidden = false; });
      window.addEventListener('appinstalled', function () { oneTap.hidden = true; });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
