/* =========================================================
   data/analysis-demos.js —— 演示配置（数据层）
   ---------------------------------------------------------
   只放“讲什么”的数据：标题、说明、公式、数值范围。
   不含任何计算与 DOM。
   ========================================================= */
(function (root) {
  'use strict';

  var HA = root.HA = root.HA || {};
  HA.Data = HA.Data || {};

  HA.Data.AnalysisDemos = {
    list: [
      {
        id: 'limit',
        index: '01',
        name: '函数极限',
        note: '两侧逼近',
        kicker: 'LIMIT / 01',
        formula: 'lim<sub>x→0</sub> sin(x) / x = 1',
        hint: '左右两个点同时向 x = 0 靠近，函数值被夹在 1 附近。',
        caption: '左右逼近',
      },
      {
        id: 'sequence',
        index: '02',
        name: '数列收敛',
        note: '逐项靠近',
        kicker: 'SEQUENCE / 02',
        formula: 'a<sub>n</sub> = (1 + 1/n)<sup>n</sup> → e',
        hint: 'n 增大时，每一项都在极限线下方，逐项靠近 e。',
        caption: '逐项靠近',
      },
      {
        id: 'area',
        index: '03',
        name: '积分面积',
        note: '区间累积',
        kicker: 'INTEGRAL / 03',
        formula: '∫<sub>0</sub><sup>t</sup> sin(x) dx = 1 − cos(t)',
        hint: '上限 t 从 0 扫到 π，蓝色面积累积为 2。',
        caption: '区间累积',
      },
      {
        id: 'series',
        index: '04',
        name: '级数逼近',
        note: '部分和',
        kicker: 'SERIES / 04',
        formula: 'Σ<sub>k=1</sub><sup>∞</sup> 1/k² = π²/6',
        hint: '柱子逐根升高，部分和越来越接近，但不会越过 π²/6。',
        caption: '部分和',
      },
    ],
    constants: {
      LIMIT_VALUE: 1,
      E_VALUE: Math.E,
      SERIES_LIMIT: Math.PI * Math.PI / 6,
      SERIES_TERMS: 24,
      SEQUENCE_TERMS: 40,
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
