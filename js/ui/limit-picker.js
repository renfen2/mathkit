/**
 * 极限入口：函数极限 / 数列极限选择弹窗。
 */
(function (HA) {
  'use strict';

  let overlay = null;
  let trigger = null;

  function open() {
    if (!overlay) return;
    overlay.hidden = false;
    const first = overlay.querySelector('.limit-option');
    if (first) first.focus();
  }

  function close() {
    if (!overlay) return;
    overlay.hidden = true;
    if (trigger) trigger.focus();
  }

  function init() {
    overlay = document.getElementById('limitPicker');
    trigger = document.querySelector('[data-limit-picker]');
    if (!overlay || !trigger) return;

    trigger.addEventListener('click', open);
    const closeBtn = document.getElementById('limitPickerClose');
    if (closeBtn) closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', function (event) {
      if (event.target === overlay) close();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !overlay.hidden) close();
    });
  }

  HA.UI = HA.UI || {};
  HA.UI.LimitPicker = { open: open, close: close };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window.HA = window.HA || {});
