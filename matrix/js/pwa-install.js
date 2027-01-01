/* =========================================================
   pwa-install.js —— 一键安装到桌面 / 主屏
   ---------------------------------------------------------
   支持 beforeinstallprompt 的浏览器：点按钮直接弹系统安装框；
   不支持的浏览器：识别真实内核 + 给出可执行的两种办法
   （跳转 Chrome / 复制网址手动粘贴），点不动会给出提示。
   ========================================================= */
(function () {
  'use strict';

  var deferred = null;
  var installed = false;
  var prompting = false;

  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
  }

  function ua() { return navigator.userAgent || ''; }
  function isIOS() { return /iPhone|iPad|iPod/i.test(ua()) && !window.MSStream; }
  function isAndroid() { return /Android/i.test(ua()); }
  function isWeChat() { return /MicroMessenger/i.test(ua()); }

  /** 取真实浏览器名：优先识别定制标记，拿不到就如实说"定制浏览器" */
  function browserName() {
    var s = ua();
    if (/MicroMessenger/i.test(s)) return '微信内置浏览器';
    if (/HuaweiBrowser/i.test(s)) return '华为浏览器';
    if (/HonorBrowser/i.test(s)) return '荣耀浏览器';
    if (/UCBrowser|UCWEB/i.test(s)) return 'UC 浏览器';
    if (/MQQBrowser|QQBrowser/i.test(s)) return 'QQ 浏览器';
    if (/BaiduBrowser|baiduboxapp/i.test(s)) return '百度浏览器';
    if (/SamsungBrowser/i.test(s)) return '三星浏览器';
    if (/MiuiBrowser|XiaoMi/i.test(s)) return '小米浏览器';
    if (/OppoBrowser|HeyTapBrowser/i.test(s)) return 'OPPO 浏览器';
    if (/VivoBrowser/i.test(s)) return 'vivo 浏览器';
    if (/Quark/i.test(s)) return '夸克浏览器';
    if (/QihooBrowser|360SE|360Browser/i.test(s)) return '360 浏览器';
    if (/Firefox|FxiOS/i.test(s)) return 'Firefox';
    if (/EdgA|Edg\//i.test(s)) return 'Edge';
    if (/iPhone|iPad|iPod/i.test(s)) return 'Safari';

    try {
      var brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
      var names = brands.map(function (b) { return b.brand; }).join(' ');
      if (/Microsoft Edge/i.test(names)) return 'Edge';
      if (/Google Chrome/i.test(names)) return 'Chrome';
      if (/Chromium/i.test(names)) return 'Chromium 内核浏览器';
    } catch (e) { /* 忽略 */ }

    if (/; wv\)|Version\/4\.0/i.test(s)) return '内嵌浏览器（Chrome 内核）';
    if (/Chrome\//i.test(s)) return '定制浏览器（Chrome 内核）';
    if (/Safari/i.test(s)) return 'Safari';
    return '当前浏览器';
  }

  /** 各浏览器「添加到桌面」的实际菜单路径 */
  function menuPath(name) {
    if (/华为浏览器|荣耀浏览器|小米浏览器|OPPO 浏览器|vivo 浏览器/.test(name)) {
      return '底部菜单键（三条横线）→ 添加到桌面 / 添加到主屏幕';
    }
    if (/UC 浏览器/.test(name)) return '底部菜单 → 添加到主屏幕';
    if (/QQ 浏览器/.test(name)) return '右下角菜单 → 添加到桌面';
    if (/夸克浏览器/.test(name)) return '右下角菜单 → 添加到桌面';
    if (/百度浏览器/.test(name)) return '底部菜单 → 添加到桌面';
    if (/360 浏览器/.test(name)) return '底部菜单 → 添加到桌面';
    if (/三星浏览器/.test(name)) return '底部菜单 → 添加到主屏幕';
    return '浏览器菜单（⋮ 或 ≡）→ 添加到主屏幕';
  }

  function toast(msg) {
    if (window.Layer) { window.Layer.toast(msg); return; }
    var el = document.getElementById('pwaToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pwaToast';
      el.className = 'pwa-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('show'); }, 3000);
  }

  function updateButtons() {
    var btns = document.querySelectorAll('[data-pwa-install]');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (installed || isStandalone()) {
        b.textContent = '已安装 ✔';
        b.disabled = true;
        b.classList.add('is-installed');
      } else {
        b.textContent = b.getAttribute('data-label') || '安装到桌面 / 主屏';
        b.disabled = false;
      }
    }
    var notes = document.querySelectorAll('[data-pwa-install-note]');
    for (var j = 0; j < notes.length; j++) {
      notes[j].textContent = (installed || isStandalone())
        ? '已安装，可从桌面 / 开始菜单打开'
        : '点击后按浏览器提示确认，装好可从桌面 / 开始菜单打开';
    }
  }

  function appUrl() {
    /* 合并站里有两个入口：门户用 portal.html，矩阵子应用用 app.html。
       按当前路径判断，避免在门户复制到矩阵页地址。 */
    var inMatrix = /\/matrix\//.test(location.pathname);
    return new URL(inMatrix ? 'app.html' : 'portal.html', location.href).href;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        ta.remove();
        if (ok) resolve(); else reject(new Error('copy failed'));
      } catch (e) { reject(e); }
    });
  }

  /* ---------- 安装指引弹窗 ---------- */
  function showGuide() {
    var old = document.getElementById('pwaGuide');
    if (old) old.remove();

    var name = browserName();
    var url = appUrl();
    var installUrl = location.pathname.indexOf('/matrix/') !== -1 ? '../install.html' : 'install.html';
    var chromeIntent = 'intent://' + url.replace(/^https?:\/\//, '') +
      '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' +
      encodeURIComponent(url) + ';end';

    var steps = '';
    if (isWeChat()) {
      steps = '<p>微信里无法安装：点右上角 <b>…</b> → <b>在浏览器打开</b>，再用 Chrome 打开本页。</p>';
    } else if (isIOS()) {
      steps = '<p>iPhone 必须用 Safari：<br>1. 底部 <b>分享</b> 按钮（方框+箭头）<br>2. <b>添加到主屏幕</b><br>3. 点 <b>添加</b></p>';
    } else if (isAndroid()) {
      steps = '<p>当前浏览器不能一键装，任选一种：</p>' +
        '<p><b>方法一</b>：点「复制网址」→ 打开 Chrome → 粘贴到地址栏 → 点安装图标。</p>' +
        '<p><b>方法二</b>：点「用 Chrome 打开」，没反应就用方法一。</p>' +
        '<p>或者：' + menuPath(name) + '（可能带地址栏、不一定能离线）。</p>';
    } else {
      var menu = /Edge/i.test(name)
        ? 'Edge 右上角 <b>…</b> → <b>应用</b> → <b>将此站点作为应用安装</b>'
        : /Chrome/i.test(name)
          ? 'Chrome 右上角 <b>⋮</b> → <b>投放、保存和分享</b> → <b>将网页作为应用安装</b>'
          : 'Chrome / Edge 右上角菜单 → <b>安装应用</b>';
      steps = '<p>当前浏览器暂时没有弹出一键安装提示。你还可以：</p>' +
        '<p><b>方法一</b>：' + menu + '。</p>' +
        '<p><b>方法二</b>：点地址栏右侧的 <b>安装</b> 图标，或查看全平台安装教程。</p>';
    }

    var box = document.createElement('div');
    box.id = 'pwaGuide';
    box.className = 'pwa-guide';
    box.innerHTML =
      '<div class="pwa-guide-card">' +
        '<div class="pwa-guide-title">安装到桌面 / 主屏</div>' +
        '<div class="pwa-guide-sub">检测到你正在用：<b>' + name + '</b>' +
          (isAndroid() && !isIOS() ? '（不支持一键安装）' : '') + '</div>' +
        '<div class="pwa-guide-body">' + steps + '</div>' +
        '<div class="pwa-guide-url">' + url + '</div>' +
        '<div class="pwa-guide-status"></div>' +
        (location.pathname.indexOf('/matrix/') !== -1
          ? '<div class="pwa-guide-url">要安装整套「数学工具箱」（含全部模块）？<br>请打开 <a href="' + installUrl + '">全平台安装教程</a> 按步骤操作。</div>'
          : '') +
        '<div class="pwa-guide-actions">' +
          '<a class="btn primary pwa-guide-guide" href="' + installUrl + '">查看全平台安装教程</a>' +
          '<button class="btn pwa-guide-copy">复制网址</button>' +
          (isAndroid() && !isIOS() && !isWeChat()
            ? '<a class="btn pwa-guide-open" href="' + chromeIntent + '">用 Chrome 打开</a>'
            : '') +
          '<button class="btn pwa-guide-close">关闭</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(box);

    box.querySelector('.pwa-guide-close').addEventListener('click', function () { box.remove(); });
    box.addEventListener('click', function (e) { if (e.target === box) box.remove(); });

    var statusEl = box.querySelector('.pwa-guide-status');
    var setStatus = function (text) {
      if (statusEl) statusEl.textContent = text;
    };

    var copyBtn = box.querySelector('.pwa-guide-copy');
    copyBtn.addEventListener('click', function () {
      copyText(url).then(function () {
        copyBtn.textContent = '已复制 ✔';
        setStatus('网址已复制，打开 Chrome 粘贴到地址栏');
      }).catch(function () {
        setStatus('复制失败，请长按上面的网址手动复制');
      });
    });

    var openBtn = box.querySelector('.pwa-guide-open');
    if (openBtn) {
      openBtn.addEventListener('click', function () {
        setStatus('正在尝试打开 Chrome…');
        setTimeout(function () {
          setStatus('没有跳转？请用「复制网址」到 Chrome 地址栏粘贴');
        }, 1500);
      });
    }
  }

  async function install() {
    if (prompting) return;
    if (installed || isStandalone()) {
      toast('已经安装过了');
      return;
    }

    if (deferred) {
      try {
        prompting = true;
        deferred.prompt();
        var choice = await deferred.userChoice;
        deferred = null;
        if (choice && choice.outcome === 'accepted') {
          installed = true;
          toast('已开始安装');
          updateButtons();
        } else {
          toast('已取消安装');
        }
      } catch (e) {
        showGuide();
      } finally {
        prompting = false;
      }
      return;
    }

    showGuide();
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    updateButtons();
  });

  window.addEventListener('appinstalled', function () {
    installed = true;
    updateButtons();
    toast('安装成功，桌面已生成图标');
  });

  document.addEventListener('DOMContentLoaded', function () {
    var btns = document.querySelectorAll('[data-pwa-install]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function (e) {
        e.preventDefault();
        install();
      });
    }
    updateButtons();
  });

  if (isStandalone()) installed = true;

  /* 供调试/测试使用 */
  window.PWAInstall = {
    showGuide: showGuide,
    install: function () { return install(); },
    canPrompt: function () { return !!deferred; },
    browserName: browserName,
    menuPath: menuPath
  };
})();
