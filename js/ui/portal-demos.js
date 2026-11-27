/* =========================================================
   ui/portal-demos.js —— 门户内嵌「把“趋近”看见」区块（交互层）
   ---------------------------------------------------------
   复用 js/data + js/domain + js/ui/analysis-demos-render.js
   ========================================================= */
(function (root) {
  'use strict';

  var HA = root.HA = root.HA || {};
  HA.UI = HA.UI || {};

  var DURATION = 6200;

  function boot() {
    var data = HA.Data && HA.Data.AnalysisDemos;
    var core = HA.Domain && HA.Domain.AnalysisDemos;
    var view = HA.UI && HA.UI.AnalysisDemosRender;
    var rail = document.getElementById('pdemoRail');
    if (!data || !core || !view || !rail) return;

    var canvas = document.getElementById('pdemoCanvas');
    var readout = document.getElementById('pdemoReadout');
    var kicker = document.getElementById('pdemoKicker');
    var progressFill = document.getElementById('pdemoProgressFill');
    var toggle = document.getElementById('pdemoToggle');
    var toggleLabel = document.getElementById('pdemoToggleLabel');
    var toggleIcon = document.getElementById('pdemoToggleIcon');

    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var index = 0;
    var progress = reduce ? 1 : 0;
    var playing = true;
    var raf = 0;
    var last = 0;

    rail.innerHTML = data.list.map(function (item, i) {
      return '<button class="pdemo-tab' + (i === 0 ? ' is-active' : '') + '" type="button"'
        + ' data-pdemo-index="' + i + '" role="tab" aria-selected="' + (i === 0) + '">'
        + '<span class="pdemo-tab-index">' + item.index + '</span>'
        + '<span class="pdemo-tab-copy"><strong>' + item.name + '</strong><small>' + item.note + '</small></span>'
        + '</button>';
    }).join('');

    function current() { return data.list[index]; }

    function paint() {
      var demo = current();
      var state = core.frameState(demo.id, progress);
      canvas.innerHTML = view.render(demo.id, state);
      readout.innerHTML = view.readout(demo.id, state).map(function (part) {
        return '<span>' + part + '</span>';
      }).join('');
      if (kicker) kicker.textContent = demo.kicker;
      if (progressFill) progressFill.style.width = (progress * 100).toFixed(1) + '%';
    }

    function setPlaying(next) {
      playing = next;
      if (toggle) toggle.setAttribute('aria-pressed', String(playing));
      if (toggleLabel) toggleLabel.textContent = playing ? '暂停' : '播放';
      if (toggleIcon) toggleIcon.textContent = playing ? '❚❚' : '▶';
    }

    function tick(now) {
      if (!playing) { raf = 0; return; }
      if (!last) last = now;
      var delta = Math.min(80, now - last);
      last = now;
      progress += delta / DURATION;
      if (progress >= 1) progress = 0;
      paint();
      raf = requestAnimationFrame(tick);
    }

    function start() {
      if (!playing || raf) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    }

    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }

    function select(i) {
      index = i;
      progress = reduce ? 1 : 0;
      Array.prototype.forEach.call(rail.querySelectorAll('.pdemo-tab'), function (tab, k) {
        tab.classList.toggle('is-active', k === i);
        tab.setAttribute('aria-selected', String(k === i));
      });
      paint();
    }

    rail.addEventListener('click', function (event) {
      var tab = event.target.closest('[data-pdemo-index]');
      if (!tab) return;
      select(Number(tab.getAttribute('data-pdemo-index')));
    });

    if (toggle) {
      toggle.addEventListener('click', function () {
        setPlaying(!playing);
        if (playing) start(); else stop();
      });
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop();
      else start();
    });

    setPlaying(playing);
    paint();
    start();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
