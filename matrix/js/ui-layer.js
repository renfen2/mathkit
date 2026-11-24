/* =========================================================
   ui-layer.js —— 界面层：浮层层级管理器
   ---------------------------------------------------------
   问题：提示框如果用固定 z-index，遇到层级更高的弹窗就会被挡住。
   解决：每次显示提示前，扫描页面上所有可见浮层的 z-index，
         取最大值 + 100 作为提示的层级，保证永远在“当前操作层”之上。
   用法：
     Layer.top()            当前最高可见层级
     Layer.raise(el)        把元素提到最高层之上
     Layer.toast(msg)       显示提示（自动层级）
     Layer.hint(msg, el)    在某个元素旁边显示气泡（自动层级）
   ========================================================= */
(function (root) {
  'use strict';

  var BASE = 2000;   /* 没有任何浮层时的基础层级 */

  function isVisible(el) {
    if (!el) return false;
    var cs = root.getComputedStyle(el);
    if (!cs) return false;
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    if (Number(cs.opacity) === 0) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  /** 扫描页面上所有浮层（position fixed/absolute 且可见）的最高 z-index */
  function isToast(el) {
    if (!el || !el.classList) return false;
    return el.id === 'toast' || el.id === 'pwaToast' || el.id === 'layerHint' ||
      el.classList.contains('toast') || el.classList.contains('pwa-toast') || el.classList.contains('layer-hint');
  }

  function top() {
    var max = 0;
    var nodes = document.querySelectorAll('body *');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var cs = root.getComputedStyle(el);
      if (!cs) continue;
      var pos = cs.position;
      if (pos !== 'fixed' && pos !== 'absolute') continue;
      var z = parseInt(cs.zIndex, 10);
      if (!isFinite(z)) continue;
      if (isToast(el)) continue;
      if (!isVisible(el)) continue;
      if (z > max) max = z;
    }
    return Math.max(max, 0);
  }

  function raise(el) {
    if (!el) return;
    el.style.zIndex = String(top() + 100);
  }

  /* ---------------- toast ---------------- */
  function toastEl() {
    var el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.hidden = true;
      document.body.appendChild(el);
    }
    return el;
  }

  function toast(msg, ms) {
    var el = toastEl();
    el.textContent = msg;
    el.hidden = false;
    raise(el);
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.hidden = true; }, ms || 2600);
  }

  /* ---------------- 气泡提示（贴着某个元素） ---------------- */
  function hint(msg, anchor, ms) {
    var old = document.getElementById('layerHint');
    if (old) old.remove();

    var box = document.createElement('div');
    box.id = 'layerHint';
    box.className = 'layer-hint';
    box.textContent = msg;
    document.body.appendChild(box);

    if (anchor && anchor.getBoundingClientRect) {
      var r = anchor.getBoundingClientRect();
      box.style.left = Math.max(8, r.left) + 'px';
      box.style.top = Math.min(root.innerHeight - 60, r.bottom + 8) + 'px';
    }
    raise(box);

    clearTimeout(box._t);
    box._t = setTimeout(function () { box.remove(); }, ms || 3000);
    return box;
  }

  root.Layer = {
    BASE: BASE,
    top: top,
    raise: raise,
    toast: toast,
    hint: hint,
    isVisible: isVisible
  };
})(typeof self !== 'undefined' ? self : this);
