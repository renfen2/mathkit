/**
 * hero-demo.js —— 门户首屏右侧的模块演示（交互层，供首屏使用）
 *
 * 四段动画循环轮播（每 7 秒切换一段，段内连续动画）：
 *   函数极限 → 数列收敛 → 积分面积 → 级数逼近
 * 鼠标悬停或切到后台时暂停。
 */
(function () {
  'use strict';

  var DURATION = 7000;
  var FRAME_MS = 1000 / 24;

  function boot() {
    var root = document.getElementById('heroDemo');
    var data = window.HA && window.HA.Data && window.HA.Data.AnalysisDemos;
    var core = window.HA && window.HA.Domain && window.HA.Domain.AnalysisDemos;
    var view = window.HA && window.HA.UI && window.HA.UI.AnalysisDemosRender;
    if (!root || !data || !core || !view) return;

    var list = data.list;
    root.innerHTML = '';

    var stage = document.createElement('div');
    stage.className = 'demo-stage';
    root.appendChild(stage);

    var dots = document.createElement('div');
    dots.className = 'demo-dots';
    root.appendChild(dots);

    var slides = list.map(function (item, index) {
      var slide = document.createElement('div');
      slide.className = 'demo-slide' + (index === 0 ? ' is-active' : '');
      slide.innerHTML = '<span class="demo-label">' + item.name + '</span>'
        + '<div class="demo-mini" data-mini></div>'
        + '<span class="demo-caption">' + item.caption + '</span>';
      stage.appendChild(slide);

      var dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'demo-dot' + (index === 0 ? ' is-active' : '');
      dot.setAttribute('aria-label', '第 ' + (index + 1) + ' 段演示');
      dot.addEventListener('click', function () { select(index); });
      dots.appendChild(dot);

      return { el: slide, canvas: slide.querySelector('[data-mini]'), dot: dot };
    });

    var index = 0;
    var progress = 0;
    var playing = true;
    var raf = 0;
    var last = 0;
    var acc = 0;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function paint() {
      var item = list[index];
      var state = core.frameState(item.id, progress);
      slides[index].canvas.innerHTML = view.render(item.id, state);
    }

    function select(next) {
      index = (next + slides.length) % slides.length;
      progress = 0;
      slides.forEach(function (slide, k) {
        slide.el.classList.toggle('is-active', k === index);
        slide.dot.classList.toggle('is-active', k === index);
      });
      paint();
    }

    function tick(now) {
      if (!playing) { raf = 0; return; }
      if (!last) last = now;
      var delta = Math.min(100, now - last);
      last = now;
      acc += delta;

      if (!reduce && acc >= FRAME_MS) {
        acc = 0;
        progress += FRAME_MS / DURATION;
        if (progress >= 1) { select(index + 1); raf = requestAnimationFrame(tick); return; }
        paint();
      }

      for (var i = 0; i < slides.length; i += 1) {
        if (i === index && !reduce) continue;
        if (!slides[i].canvas.dataset.painted) {
          var item = list[i];
          slides[i].canvas.innerHTML = view.render(item.id, core.frameState(item.id, 0.55));
          slides[i].canvas.dataset.painted = '1';
        }
      }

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

    document.addEventListener('visibilitychange', function () {
      playing = !document.hidden;
      if (playing) start(); else stop();
    });

    root.addEventListener('mouseenter', function () { playing = false; stop(); });
    root.addEventListener('mouseleave', function () { playing = true; start(); });

    if (reduce) {
      progress = 1;
      slides.forEach(function (slide, i) {
        var item = list[i];
        slide.canvas.innerHTML = view.render(item.id, core.frameState(item.id, 0.55));
      });
      paint();
      return;
    }

    paint();
    start();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
