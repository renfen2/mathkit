/**
 * onboarding.js —— 新手引导引擎
 *
 * 用法：页面里定义 window.TOUR_STEPS 与 window.TOUR_KEY（可选），
 * 本文件会在 DOMContentLoaded 时检查是否已经看过：
 *   - 看过：不打扰
 *   - 没看过：自动开始（?notour=1 可跳过，方便测试）
 *
 * 步骤格式：
 *   { welcome: true, title, body }                 欢迎卡片（不遮罩）
 *   { sel: '选择器', title, body, placement: 'bottom'|'top'|'left'|'right' }
 *
 * 也可手动调用：Onboarding.start(steps, key) / Onboarding.resetAll()
 */
(function () {
  'use strict';

  var PREFIX = 'ha-tour:';
  var root = null;
  var steps = [];
  var index = 0;
  var currentKey = '';
  var currentStep = null;
  var raf = 0;
  var lastTarget = null;

  function boostTarget(element) {
    if (lastTarget && lastTarget !== element) lastTarget.classList.remove('tour-target-boost');
    lastTarget = element;
    if (element) element.classList.add('tour-target-boost');
  }

  function hasSeen(key) {
    try { return localStorage.getItem(PREFIX + key) === '1'; } catch (error) { return false; }
  }

  function markSeen(key) {
    try { localStorage.setItem(PREFIX + key, '1'); } catch (error) { /* 忽略 */ }
  }

  function resetAll() {
    try {
      Object.keys(localStorage)
        .filter(function (key) { return key.indexOf(PREFIX) === 0; })
        .forEach(function (key) { localStorage.removeItem(key); });
    } catch (error) { /* 忽略 */ }
  }

  function resolve(step) {
    if (!step || !step.sel) return null;
    if (typeof step.sel === 'function') return step.sel();
    var nodes = document.querySelectorAll(step.sel);
    if (!nodes.length) return null;
    // 优先取可见的那个
    for (var i = 0; i < nodes.length; i += 1) {
      var rect = nodes[i].getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return nodes[i];
    }
    return nodes[0];
  }

  function destroy() {
    if (lastTarget) {
      lastTarget.classList.remove('tour-target-boost');
      lastTarget = null;
    }
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null;
    currentStep = null;
    window.removeEventListener('resize', schedulePosition);
    window.removeEventListener('scroll', schedulePosition, true);
  }

  var ALL_TOUR_KEYS = ['portal', 'portal-settings', 'linear', 'matrix', 'set', 'derivative'];

  /** 跳过全部教程：把已知页面的“已看过”全部标记，之后不再出现 */
  function skipAll() {
    ALL_TOUR_KEYS.forEach(function (key) { markSeen(key); });
    destroy();
  }

  function finish(skipped) {
    if (currentKey) markSeen(currentKey);
    destroy();
    if (typeof window === 'function') { /* 保持简单 */ }
    if (skipped) return;
  }

  function clearStepDom() {
    ['tour-block', 'tour-spotlight', 'tour-tooltip', 'tour-center', 'tour-arrow'].forEach(function (cls) {
      var node = root && root.querySelector('.' + cls);
      if (node) node.remove();
    });
  }

  function buildTooltip(step, rect) {
    var tip = document.createElement('div');
    tip.className = 'tour-tooltip';
    tip.innerHTML =
      '<h4>' + step.title + '<span class="tour-progress">' + (index + 1) + ' / ' + steps.length + '</span></h4>' +
      '<p>' + step.body + '</p>' +
      '<div class="tour-actions">' +
        '<button class="btn" data-tour-skip-all style="margin-right:auto">跳过全部</button>' +
        '<button class="btn" data-tour-skip>跳过</button>' +
        '<button class="btn primary" data-tour-next>' + (index === steps.length - 1 ? '开始使用' : '下一步') + '</button>' +
      '</div>';
    return tip;
  }

  function place(step, target) {
    clearStepDom();

    var block = document.createElement('div');
    block.className = 'tour-block';
    root.appendChild(block);

    boostTarget(target);

    var rect = target.getBoundingClientRect();
    var pad = 6;

    var spot = document.createElement('div');
    spot.className = 'tour-spotlight';
    spot.style.top = (rect.top - pad) + 'px';
    spot.style.left = (rect.left - pad) + 'px';
    spot.style.width = (rect.width + pad * 2) + 'px';
    spot.style.height = (rect.height + pad * 2) + 'px';
    root.appendChild(spot);

    var tip = buildTooltip(step, rect);
    root.appendChild(tip);

    // 先放上去量尺寸，再定位
    tip.style.visibility = 'hidden';
    var tw = tip.offsetWidth;
    var th = tip.offsetHeight;
    tip.style.visibility = '';

    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var margin = 10;
    var placement = step.placement || 'bottom';
    var left = rect.left + rect.width / 2 - tw / 2;
    var top;

    if (placement === 'bottom' && rect.bottom + th + margin + 14 > vh) placement = 'top';
    if (placement === 'top' && rect.top - th - margin - 14 < 0) placement = 'bottom';

    if (placement === 'bottom') {
      top = rect.bottom + margin + 10;
    } else if (placement === 'top') {
      top = rect.top - th - margin - 10;
    } else if (placement === 'left') {
      left = rect.left - tw - margin - 10;
      top = rect.top + rect.height / 2 - th / 2;
    } else {
      left = rect.right + margin + 10;
      top = rect.top + rect.height / 2 - th / 2;
    }

    left = Math.max(10, Math.min(vw - tw - 10, left));
    top = Math.max(10, Math.min(vh - th - 10, top));
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';

    var arrow = document.createElement('div');
    arrow.className = 'tour-arrow';
    var cx = Math.max(left + 18, Math.min(left + tw - 18, rect.left + rect.width / 2));
    if (placement === 'bottom') {
      arrow.style.left = (cx - left - 6) + 'px';
      arrow.style.top = '-6px';
    } else if (placement === 'top') {
      arrow.style.left = (cx - left - 6) + 'px';
      arrow.style.top = (th - 6) + 'px';
    } else if (placement === 'left') {
      arrow.style.left = (tw - 6) + 'px';
      arrow.style.top = Math.max(10, Math.min(th - 18, rect.top + rect.height / 2 - top - 6)) + 'px';
    } else {
      arrow.style.left = '-6px';
      arrow.style.top = Math.max(10, Math.min(th - 18, rect.top + rect.height / 2 - top - 6)) + 'px';
    }
    tip.appendChild(arrow);

    bindActions(tip);
  }

  function bindActions(container) {
    var skip = container.querySelector('[data-tour-skip]');
    if (skip) skip.addEventListener('click', function () { finish(true); });

    var skipAllBtn = container.querySelector('[data-tour-skip-all]');
    if (skipAllBtn) skipAllBtn.addEventListener('click', function () { skipAll(); });

    var next = container.querySelector('[data-tour-next]');
    if (next) {
      next.addEventListener('click', function () {
        if (index >= steps.length - 1) { finish(false); return; }
        index += 1;
        go();
      });
    }
  }

  function showWelcome(step) {
    clearStepDom();
    var block = document.createElement('div');
    block.className = 'tour-block tour-block--dim';
    root.appendChild(block);

    var card = document.createElement('div');
    card.className = 'tour-center';
    card.innerHTML =
      '<h3>' + step.title + '</h3>' +
      '<p>' + step.body + '</p>' +
      '<div class="tour-actions">' +
        '<button class="btn" data-tour-skip>跳过本页</button>' +
        '<button class="btn" data-tour-skip-all>跳过全部教程</button>' +
        '<button class="btn primary" data-tour-next>开始</button>' +
      '</div>';
    root.appendChild(card);
    bindActions(card);
  }

  function advance() {
    if (index >= steps.length - 1) { finish(false); return; }
    index += 1;
    go();
  }

  function go() {
    if (!root) return;
    var step = steps[index];
    if (!step) { finish(false); return; }

    if (step.before) {
      try { step.before(); } catch (error) { /* 忽略 */ }
    }

    if (step.welcome || !step.sel) {
      showWelcome(step);
      return;
    }

    var target = resolve(step);
    if (!target) { advance(); return; }

    currentStep = step;
    try {
      /* 用瞬时滚动，避免“边滚边定位”把气泡甩到左上角 */
      target.scrollIntoView({ block: 'center', inline: 'center', behavior: 'auto' });
    } catch (error) { /* 忽略 */ }

    var attempts = 0;
    var secondPass = false;

    function draw() {
      if (!currentStep) return;
      var element = resolve(currentStep);
      if (!element) { advance(); return; }

      var rect = element.getBoundingClientRect();
      if ((rect.width === 0 || rect.height === 0) && attempts < 4) {
        attempts += 1;
        setTimeout(draw, 260);
        return;
      }
      /* 一直不可见（比如面板还没展开）：跳过这一步，避免气泡贴在左上角 */
      if (rect.width === 0 || rect.height === 0) { advance(); return; }

      place(currentStep, element);

      /* 再补一次定位，防止字体/图片加载后尺寸变化 */
      if (!secondPass) {
        secondPass = true;
        setTimeout(function () {
          if (!currentStep) return;
          var again = resolve(currentStep);
          if (again) place(currentStep, again);
        }, 420);
      }
    }

    setTimeout(draw, 140);
    if (!raf) {
      window.addEventListener('resize', schedulePosition);
      window.addEventListener('scroll', schedulePosition, true);
    }
  }

  function schedulePosition() {
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function () {
      raf = 0;
      if (!currentStep || !root) return;
      var element = resolve(currentStep);
      if (element) place(currentStep, element);
    });
  }

  function start(list, key, force) {
    var tourKey = key || window.TOUR_KEY || location.pathname;

    if (!force && hasSeen(tourKey)) return false;

    // 同一时间只跑一个
    if (root) return false;

    steps = (list || []).slice();
    if (!steps.length) return false;

    currentKey = tourKey;
    index = 0;

    root = document.createElement('div');
    root.className = 'tour-root';
    document.body.appendChild(root);

    go();
    return true;
  }

  function startOnce(list, key) {
    return start(list, key, false);
  }

  /* 自动启动：页面定义 TOUR_STEPS 即可 */
  function autoStart() {
    if (/[?&]notour=1/.test(location.search)) return;
    if (document.body && document.body.dataset && document.body.dataset.tourManual === '1') return;
    var page = document.body && document.body.dataset ? document.body.dataset.tourPage : '';
    var list = window.TOUR_STEPS || (window.TOURS && page ? window.TOURS[page] : null);
    if (!list || !list.length) return;

    /* ?tour=1：强制重播（从设置里点某个模块教程时用） */
    if (/[?&]tour=1/.test(location.search)) {
      start(list, window.TOUR_KEY || page, true);
      return;
    }

    startOnce(list, window.TOUR_KEY || page);
  }

  window.Onboarding = {
    start: start,
    startOnce: startOnce,
    hasSeen: hasSeen,
    markSeen: markSeen,
    resetAll: resetAll,
    isActive: function () { return !!root; },
    skipAll: skipAll,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoStart);
  } else {
    autoStart();
  }
})();
