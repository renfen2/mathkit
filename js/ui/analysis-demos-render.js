/* =========================================================
   ui/analysis-demos-render.js —— 四段演示的 SVG 渲染（渲染层）
   ---------------------------------------------------------
   输入领域层状态，输出 SVG 字符串与读数文本；不绑定事件。
   ========================================================= */
(function (root) {
  'use strict';

  var HA = root.HA = root.HA || {};
  HA.UI = HA.UI || {};

  var W = 640;
  var H = 320;
  var M = { top: 26, right: 22, bottom: 42, left: 54 };
  var PLOT_W = W - M.left - M.right;
  var PLOT_H = H - M.top - M.bottom;

  function esc(value) {
    return String(value).replace(/[&<>"]/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch];
    });
  }

  function num(value, digits) {
    var d = digits === undefined ? 3 : digits;
    if (!Number.isFinite(value)) return '—';
    return value.toFixed(d);
  }

  function scaleX(domain, value) {
    return M.left + ((value - domain[0]) / (domain[1] - domain[0])) * PLOT_W;
  }

  function scaleY(domain, value) {
    return M.top + PLOT_H - ((value - domain[0]) / (domain[1] - domain[0])) * PLOT_H;
  }

  function grid(xDomain, yDomain, xTicks, xLabels, yTicks, yLabels) {
    var parts = [];
    (yTicks || []).forEach(function (tick, index) {
      var y = scaleY(yDomain, tick);
      parts.push('<line class="ad-grid" x1="' + M.left + '" y1="' + y.toFixed(2) + '" x2="' + (W - M.right) + '" y2="' + y.toFixed(2) + '"></line>');
      parts.push('<text class="ad-tick" x="' + (M.left - 8) + '" y="' + (y + 3).toFixed(2) + '" text-anchor="end">'
        + esc(yLabels && yLabels[index] !== undefined ? yLabels[index] : num(tick, 2)) + '</text>');
    });
    (xTicks || []).forEach(function (tick, index) {
      var x = scaleX(xDomain, tick);
      parts.push('<line class="ad-grid" x1="' + x.toFixed(2) + '" y1="' + M.top + '" x2="' + x.toFixed(2) + '" y2="' + (M.top + PLOT_H) + '"></line>');
      parts.push('<text class="ad-tick" x="' + x.toFixed(2) + '" y="' + (H - 20) + '" text-anchor="middle">'
        + esc(xLabels && xLabels[index] !== undefined ? xLabels[index] : num(tick, 1)) + '</text>');
    });
    return parts.join('');
  }

  function frame(content) {
    return '<svg class="ad-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="数学分析演示">'
      + '<line class="ad-axis" x1="' + M.left + '" y1="' + (M.top + PLOT_H) + '" x2="' + (W - M.right) + '" y2="' + (M.top + PLOT_H) + '"></line>'
      + '<line class="ad-axis" x1="' + M.left + '" y1="' + M.top + '" x2="' + M.left + '" y2="' + (M.top + PLOT_H) + '"></line>'
      + content
      + '</svg>';
  }

  function pathFrom(points, domainX, domainY) {
    if (!points.length) return '';
    return points.map(function (point, index) {
      return (index === 0 ? 'M' : 'L') + scaleX(domainX, point.x).toFixed(2) + ' ' + scaleY(domainY, point.y).toFixed(2);
    }).join(' ');
  }

  /* ---------- 01 函数极限 ---------- */
  function renderLimit(state) {
    var xDomain = [-4, 4];
    var yDomain = [-0.35, 1.25];
    var curve = [];
    for (var i = 0; i <= 240; i += 1) {
      var x = -4 + (8 * i) / 240;
      curve.push({ x: x, y: x === 0 ? 1 : Math.sin(x) / x });
    }
    var oneY = scaleY(yDomain, 1);
    var zeroX = scaleX(xDomain, 0);
    var parts = [];
    parts.push(grid(xDomain, yDomain, [-4, -2, 2, 4], ['-4', '-2', '2', '4'], [0, 0.5, 1], ['0', '0.5', '1']));
    parts.push('<line class="ad-guide" x1="' + M.left + '" y1="' + oneY + '" x2="' + (W - M.right) + '" y2="' + oneY + '"></line>');
    parts.push('<text class="ad-note" x="' + (W - M.right) + '" y="' + (oneY - 6) + '" text-anchor="end">y = 1</text>');
    parts.push('<line class="ad-axis-dash" x1="' + zeroX + '" y1="' + M.top + '" x2="' + zeroX + '" y2="' + (M.top + PLOT_H) + '"></line>');
    parts.push('<path class="ad-curve" d="' + pathFrom(curve, xDomain, yDomain) + '"></path>');
    [['left', 'ad-dot-blue'], ['right', 'ad-dot-green']].forEach(function (pair) {
      var point = state[pair[0]];
      parts.push('<g class="' + pair[1] + '">'
        + '<circle class="ad-halo" cx="' + scaleX(xDomain, point.x) + '" cy="' + scaleY(yDomain, point.y) + '" r="9"></circle>'
        + '<circle class="ad-dot" cx="' + scaleX(xDomain, point.x) + '" cy="' + scaleY(yDomain, point.y) + '" r="3.6"></circle>'
        + '</g>');
    });
    parts.push('<text class="ad-note" x="' + (W - M.right) + '" y="' + (H - 6) + '" text-anchor="end">x</text>');
    return frame(parts.join(''));
  }

  /* ---------- 02 数列收敛 ---------- */
  function renderSequence(state) {
    var last = state.values[state.values.length - 1].n;
    var xDomain = [0.5, last + 0.5];
    var yDomain = [2.05, 2.8];
    var eY = scaleY(yDomain, Math.E);
    var parts = [];
    parts.push(grid(xDomain, yDomain, [1, 10, 20, 30, last], ['1', '10', '20', '30', String(last)], [2.1, 2.3, 2.5, 2.7], ['2.1', '2.3', '2.5', '2.7']));
    parts.push('<line class="ad-guide ad-guide-green" x1="' + M.left + '" y1="' + eY + '" x2="' + (W - M.right) + '" y2="' + eY + '"></line>');
    parts.push('<text class="ad-note ad-note-green" x="' + (W - M.right) + '" y="' + (eY - 6) + '" text-anchor="end">e ≈ 2.718</text>');
    state.values.forEach(function (point, index) {
      var active = index <= state.index;
      parts.push('<circle class="ad-seq-dot' + (active ? ' is-on' : '') + (index === state.index ? ' is-current' : '') + '"'
        + ' cx="' + scaleX(xDomain, point.n).toFixed(2) + '" cy="' + scaleY(yDomain, point.y).toFixed(2) + '" r="4"></circle>');
    });
    return frame(parts.join(''));
  }

  /* ---------- 03 积分面积 ---------- */
  function renderArea(state) {
    var xDomain = [0, Math.PI];
    var yDomain = [0, 1.12];
    var curve = [];
    for (var i = 0; i <= 180; i += 1) {
      var x = (Math.PI * i) / 180;
      curve.push({ x: x, y: Math.sin(x) });
    }
    var baseY = scaleY(yDomain, 0);
    var areaPath = state.samples.length
      ? pathFrom(state.samples, xDomain, yDomain)
        + ' L' + scaleX(xDomain, state.samples[state.samples.length - 1].x).toFixed(2) + ' ' + baseY
        + ' L' + scaleX(xDomain, 0).toFixed(2) + ' ' + baseY + ' Z'
      : '';
    var boundaryX = scaleX(xDomain, state.t);
    var parts = [];
    parts.push(grid(xDomain, yDomain, [0, Math.PI / 2, Math.PI], ['0', 'π/2', 'π'], [0, 0.5, 1], ['0', '0.5', '1']));
    parts.push('<path class="ad-area" d="' + areaPath + '"></path>');
    parts.push('<path class="ad-curve" d="' + pathFrom(curve, xDomain, yDomain) + '"></path>');
    parts.push('<line class="ad-boundary" x1="' + boundaryX + '" y1="' + M.top + '" x2="' + boundaryX + '" y2="' + baseY + '"></line>');
    parts.push('<circle class="ad-dot ad-dot-blue" cx="' + boundaryX + '" cy="' + baseY + '" r="3.6"></circle>');
    parts.push('<text class="ad-note" x="' + (W - M.right) + '" y="' + (H - 6) + '" text-anchor="end">x</text>');
    return frame(parts.join(''));
  }

  /* ---------- 04 级数逼近 ---------- */
  function renderSeries(state) {
    var total = state.values.length;
    var xDomain = [0.5, total + 0.5];
    var yDomain = [0, 1.85];
    var limitY = scaleY(yDomain, state.limit);
    var step = PLOT_W / total;
    var barWidth = Math.min(18, step * 0.52);
    var parts = [];
    parts.push(grid(xDomain, yDomain, [1, 6, 12, 18, total], ['1', '6', '12', '18', String(total)], [0, 0.5, 1, 1.5], ['0', '0.5', '1', '1.5']));
    parts.push('<line class="ad-guide ad-guide-green" x1="' + M.left + '" y1="' + limitY + '" x2="' + (W - M.right) + '" y2="' + limitY + '"></line>');
    parts.push('<text class="ad-note ad-note-green" x="' + (W - M.right) + '" y="' + (limitY - 6) + '" text-anchor="end">π²/6 ≈ 1.645</text>');
    var baseY = scaleY(yDomain, 0);
    state.values.forEach(function (point, index) {
      var x = scaleX(xDomain, point.k) - barWidth / 2;
      var y = scaleY(yDomain, point.sum);
      var on = index < state.count;
      parts.push('<rect class="ad-bar' + (on ? ' is-on' : '') + (index === state.count - 1 ? ' is-current' : '') + '"'
        + ' x="' + x.toFixed(2) + '" y="' + y.toFixed(2) + '" width="' + barWidth.toFixed(2) + '" height="' + (baseY - y).toFixed(2) + '" rx="2"></rect>');
    });
    return frame(parts.join(''));
  }

  function render(id, state) {
    if (id === 'limit') return renderLimit(state);
    if (id === 'sequence') return renderSequence(state);
    if (id === 'area') return renderArea(state);
    if (id === 'series') return renderSeries(state);
    return '';
  }

  /* 读数文本：页面与首屏共用 */
  function readout(id, state) {
    if (id === 'limit') return ['δ = ' + num(state.delta, 3), 'f(δ) = ' + num(state.right.y, 5), '→ 1'];
    if (id === 'sequence') return ['n = ' + state.current.n, 'aₙ = ' + num(state.current.y, 4), 'e ≈ 2.7183'];
    if (id === 'area') return ['t = ' + num(state.t, 3), '面积 = ' + num(state.area, 3), '→ 2'];
    if (id === 'series') return ['n = ' + state.count, 'Sₙ = ' + num(state.values[state.count - 1].sum, 4), '→ 1.6449'];
    return ['', '', ''];
  }

  HA.UI.AnalysisDemosRender = { render: render, readout: readout, W: W, H: H };
})(typeof window !== 'undefined' ? window : globalThis);
