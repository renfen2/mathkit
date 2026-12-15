/* =========================================================
   expr-viewer.js —— 长表达式横向滑动 + 完整查看弹窗
   ---------------------------------------------------------
   所有结果表达式统一包一层 .expr-box：
     - 内容超出时横向滚动
     - 右下角出现小按钮，点击打开完整表达式
   ========================================================= */
(function (root) {
  'use strict';

  let overlay = null;
  let fullEl = null;
  let closeBtn = null;
  let lastFocus = null;
  let scanQueued = false;

  function ensureModal() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.className = 'expr-overlay';
    overlay.id = 'exprOverlay';
    overlay.hidden = true;

    const panel = document.createElement('section');
    panel.className = 'expr-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', '完整表达式');

    const head = document.createElement('div');
    head.className = 'expr-head';
    const title = document.createElement('strong');
    title.className = 'expr-head-title';
    title.textContent = '完整表达式';
    closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn';
    closeBtn.textContent = '关闭';
    head.appendChild(title);
    head.appendChild(closeBtn);

    fullEl = document.createElement('div');
    fullEl.className = 'expr-full';
    fullEl.id = 'exprFull';

    panel.appendChild(head);
    panel.appendChild(fullEl);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) close();
    });
    document.addEventListener('keydown', (event) => {
      if (!overlay.hidden && event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    });
  }

  function restoreFocus() {
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    lastFocus = null;
  }

  function close() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    document.body.classList.remove('expr-modal-open');
    restoreFocus();
  }

  function openFromBox(box) {
    const content = box && box.querySelector('.expr-content');
    if (!content) return;
    ensureModal();
    lastFocus = document.activeElement;
    fullEl.innerHTML = content.innerHTML;
    overlay.hidden = false;
    document.body.classList.add('expr-modal-open');
    if (closeBtn) closeBtn.focus();
  }

  function wrapHtml(html) {
    return '<span class="expr-box">' +
      '<span class="expr-content">' + (html == null ? '' : String(html)) + '</span>' +
      '<button type="button" class="expr-open" title="查看完整表达式" aria-label="查看完整表达式">⤢</button>' +
      '</span>';
  }

  function scan(root) {
    const scope = root || document;
    const boxes = scope.querySelectorAll ? scope.querySelectorAll('.expr-box') : [];
    boxes.forEach((box) => {
      const content = box.querySelector('.expr-content');
      if (!content) return;
      const overflow = content.scrollWidth > content.clientWidth + 1;
      box.classList.toggle('has-overflow', overflow);
    });
  }

  function scheduleScan() {
    if (scanQueued) return;
    scanQueued = true;
    requestAnimationFrame(() => {
      scanQueued = false;
      scan();
    });
  }

  function init() {
    document.addEventListener('click', (event) => {
      const target = event.target;
      const btn = target && target.closest ? target.closest('.expr-open') : null;
      if (!btn) return;
      event.preventDefault();
      event.stopPropagation();
      openFromBox(btn.closest('.expr-box'));
    });

    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(scheduleScan).observe(document.body, {
        childList: true,
        subtree: true,
      });
    }
    window.addEventListener('resize', scheduleScan);
    scheduleScan();
  }

  root.ExprViewer = {
    wrapHtml,
    scan,
    openFromBox,
    init,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
