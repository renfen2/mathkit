/* =========================================================
   domain/analysis-demos-core.js —— 四段演示的数学内核（领域层）
   ---------------------------------------------------------
   纯函数：输入 0~1 的进度或项数，输出坐标/数值。
   不出现 document / localStorage / fetch。
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else {
    var HA = root.HA = root.HA || {};
    HA.Domain = HA.Domain || {};
    HA.Domain.AnalysisDemos = factory();
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var TAU = Math.PI * 2;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  /* 函数极限：sin(x)/x，x→0，左右两点同时逼近 */
  function limitState(progress) {
    var p = clamp(Number(progress) || 0, 0, 1);
    var delta = 0.9 * Math.pow(0.02, p);
    var leftX = -delta;
    var rightX = delta;
    return {
      delta: delta,
      left: { x: leftX, y: leftX === 0 ? 1 : Math.sin(leftX) / leftX },
      right: { x: rightX, y: rightX === 0 ? 1 : Math.sin(rightX) / rightX },
      value: 1,
    };
  }

  /* 数列：a_n = (1 + 1/n)^n */
  function sequenceValue(n) {
    var k = Math.max(1, Number(n) || 1);
    return Math.pow(1 + 1 / k, k);
  }

  function sequenceState(index, total) {
    var count = Math.max(2, Number(total) || 40);
    var i = clamp(Math.floor(Number(index) || 0), 0, count - 1);
    var values = [];
    for (var n = 1; n <= count; n += 1) values.push({ n: n, y: sequenceValue(n) });
    return { index: i, values: values, current: values[i], e: Math.E };
  }

  /* 积分面积：∫₀ᵗ sin(x) dx = 1 − cos(t) */
  function areaState(progress) {
    var p = clamp(Number(progress) || 0, 0, 1);
    var t = Math.PI * p;
    var samples = [];
    var steps = 60;
    for (var i = 0; i <= steps; i += 1) {
      var x = t * (i / steps);
      samples.push({ x: x, y: Math.sin(x) });
    }
    return { t: t, area: 1 - Math.cos(t), samples: samples, maxT: Math.PI, total: 2 };
  }

  /* 级数：Σ 1/k² 的部分和 */
  function seriesState(count) {
    var total = 24;
    var n = clamp(Math.floor(Number(count) || 1), 1, total);
    var sums = [];
    var acc = 0;
    for (var k = 1; k <= total; k += 1) {
      acc += 1 / (k * k);
      sums.push({ k: k, sum: acc });
    }
    return { count: n, values: sums, limit: Math.PI * Math.PI / 6 };
  }

  /* 动画帧（0~1）→ 四项统一状态 */
  function frameState(id, progress) {
    if (id === 'limit') return limitState(progress);
    if (id === 'sequence') return sequenceState(Math.round(clamp(progress, 0, 1) * 39), 40);
    if (id === 'area') return areaState(progress);
    if (id === 'series') return seriesState(Math.round(1 + clamp(progress, 0, 1) * 23));
    return null;
  }

  return {
    clamp: clamp,
    limitState: limitState,
    sequenceValue: sequenceValue,
    sequenceState: sequenceState,
    areaState: areaState,
    seriesState: seriesState,
    frameState: frameState,
    constants: { LIMIT_VALUE: 1, E_VALUE: Math.E, SERIES_LIMIT: Math.PI * Math.PI / 6, TAU: TAU },
  };
});
