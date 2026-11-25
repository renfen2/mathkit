/**
 * hero-demo.js —— 门户首屏右侧的模块小演示轮播
 *
 * 每 4 秒换一个模块的简短演示：线性方程组 → 矩阵计算 → 集合运算 → 导数与切线。
 * 鼠标悬停或切到后台时暂停。
 */
(function () {
  'use strict';

  var SLIDES = [
    {
      label: '线性方程组',
      body: '<div class="demo-matrix"><span>2</span><span>1</span><span>−1</span>'
        + '<span>−3</span><span>−1</span><span>2</span>'
        + '<span>−2</span><span>1</span><span>2</span></div>',
      caption: 'A · x = b　→　x = (2, 1, −1)',
    },
    {
      label: '矩阵计算',
      body: '<div class="demo-matrix demo-matrix--2"><span>3</span><span>1</span>'
        + '<span>2</span><span>4</span></div>',
      caption: 'det A = 10　|　A⁻¹ 存在',
    },
    {
      label: '集合运算',
      body: '<div class="demo-code">A = {1, 2, 3}<br>B = {3, 4}</div>',
      caption: 'A ∩ B = {3}　　A ∪ B = {1, 2, 3, 4}',
    },
    {
      label: '导数与切线',
      body: '<div class="demo-code">f(x) = x²<br>f′(x) = 2x</div>',
      caption: 'x₀ = 1　→　切线 y = 2x − 1',
    },
  ];

  var INTERVAL = 4000;

  function build(root) {
    var slides = SLIDES.map(function (slide, index) {
      return '<div class="demo-slide' + (index === 0 ? ' is-active' : '') + '">'
        + '<span class="demo-label">' + slide.label + '</span>'
        + slide.body
        + '<span class="demo-caption">' + slide.caption + '</span>'
        + '</div>';
    }).join('');

    var dots = SLIDES.map(function (_, index) {
      return '<button type="button" class="demo-dot' + (index === 0 ? ' is-active' : '')
        + '" data-slide="' + index + '" aria-label="第 ' + (index + 1) + ' 个演示"></button>';
    }).join('');

    root.innerHTML = '<div class="demo-stage">' + slides + '</div><div class="demo-dots">' + dots + '</div>';
    return root;
  }

  function boot() {
    var root = document.getElementById('heroDemo');
    if (!root) return;
    build(root);

    var slides = Array.prototype.slice.call(root.querySelectorAll('.demo-slide'));
    var dots = Array.prototype.slice.call(root.querySelectorAll('.demo-dot'));
    var current = 0;
    var timer = null;
    var paused = false;

    function show(index) {
      current = (index + slides.length) % slides.length;
      slides.forEach(function (node, i) {
        node.classList.toggle('is-active', i === current);
      });
      dots.forEach(function (node, i) {
        node.classList.toggle('is-active', i === current);
      });
    }

    function next() { show(current + 1); }

    function start() {
      stop();
      timer = setInterval(function () {
        if (!paused && !document.hidden) next();
      }, INTERVAL);
    }

    function stop() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    dots.forEach(function (dot) {
      dot.addEventListener('click', function () {
        show(Number(dot.getAttribute('data-slide')));
        start();
      });
    });

    root.addEventListener('mouseenter', function () { paused = true; });
    root.addEventListener('mouseleave', function () { paused = false; });
    document.addEventListener('visibilitychange', function () {
      paused = document.hidden;
    });

    start();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
