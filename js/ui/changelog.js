/* =========================================================
   ui/changelog.js —— 版本更新日志弹窗（界面层）
   ---------------------------------------------------------
   数据来自 js/data/changelog.js，入口是门户顶栏的「更新日志」按钮。
   ========================================================= */
(function (root) {
  'use strict';

  var HA = root.HA = root.HA || {};
  HA.UI = HA.UI || {};

  var overlay = null;
  var panel = null;
  var listEl = null;
  var closeBtn = null;
  var lastFocus = null;
  var rendered = false;

  function getData() {
    var data = HA.Data && HA.Data.Changelog;
    return data && Array.isArray(data.versions) ? data.versions : [];
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function build() {
    if (overlay) return;

    overlay = el('div', 'changelog-overlay');
    overlay.id = 'changelogOverlay';
    overlay.hidden = true;

    panel = el('section', 'changelog-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'changelogTitle');

    var head = el('div', 'changelog-head');
    var headMain = el('div', 'changelog-head-main');
    var title = el('h2', 'changelog-title', '版本更新日志');
    title.id = 'changelogTitle';
    var sub = el('p', 'changelog-sub');
    sub.id = 'changelogSub';

    headMain.appendChild(title);
    headMain.appendChild(sub);
    head.appendChild(headMain);

    closeBtn = el('button', 'btn changelog-close', '关闭');
    closeBtn.type = 'button';
    closeBtn.id = 'changelogClose';
    head.appendChild(closeBtn);

    listEl = el('div', 'changelog-list');
    listEl.id = 'changelogList';

    panel.appendChild(head);
    panel.appendChild(listEl);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) close();
    });
  }

  function render() {
    if (rendered) return;
    rendered = true;

    var versions = getData();
    var sub = document.getElementById('changelogSub');
    if (sub) {
      sub.textContent = '数学工具箱 · 共 ' + versions.length + ' 个版本 · 从最新到最早';
    }

    listEl.innerHTML = '';
    versions.forEach(function (entry, index) {
      var card = el('article', 'changelog-card' + (index === 0 ? ' is-latest' : ''));
      if (index === 0) card.setAttribute('data-latest', '1');

      var cardHead = el('div', 'changelog-card-head');
      var titleWrap = el('div', 'changelog-title-wrap');
      var ver = el('strong', 'changelog-ver', 'V' + entry.version);
      var cardTitle = el('span', 'changelog-card-title', entry.title || '');
      titleWrap.appendChild(ver);
      if (index === 0) titleWrap.appendChild(el('span', 'changelog-latest', '最新'));
      titleWrap.appendChild(cardTitle);

      var date = el('span', 'changelog-date', entry.date || '');
      cardHead.appendChild(titleWrap);
      cardHead.appendChild(date);
      card.appendChild(cardHead);

      var items = Array.isArray(entry.items) ? entry.items : [];
      if (items.length) {
        var ul = el('ul', 'changelog-items');
        items.forEach(function (item) {
          ul.appendChild(el('li', null, item));
        });
        card.appendChild(ul);
      }

      listEl.appendChild(card);
    });
  }

  function onKeydown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  }

  function open() {
    build();
    render();
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add('changelog-open');
    document.addEventListener('keydown', onKeydown);
    if (closeBtn) closeBtn.focus();
  }

  function close() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    document.body.classList.remove('changelog-open');
    document.removeEventListener('keydown', onKeydown);
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  function init() {
    var btn = document.getElementById('changelogBtn');
    if (btn) btn.addEventListener('click', open);
  }

  HA.UI.Changelog = {
    init: init,
    open: open,
    close: close
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
