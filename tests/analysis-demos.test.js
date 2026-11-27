(function () {
  'use strict';

  const { test, assert, assertEqual } = window.Test;
  const Demos = window.HA.Domain.AnalysisDemos;

  test('演示内核：函数极限左右逼近都很接近 1', () => {
    const start = Demos.limitState(0);
    assert(start.delta > 0.5, '起始 δ 应较大');
    assert(Math.abs(start.left.y - 1) < 0.2, '左点应接近 1');
    assert(Math.abs(start.right.y - 1) < 0.2, '右点应接近 1');

    const end = Demos.limitState(1);
    assert(end.delta < 0.05, '结束 δ 应很小');
    assert(Math.abs(end.right.y - 1) < 0.001, '末态应几乎等于 1');
  });

  test('演示内核：数列 (1+1/n)^n 单调递增且趋近 e', () => {
    assertEqual(Demos.sequenceValue(1), 2);
    let previous = 0;
    for (let n = 1; n <= 200; n += 1) {
      const value = Demos.sequenceValue(n);
      assert(value > previous, '应单调递增');
      previous = value;
    }
    assert(Math.abs(Demos.sequenceValue(5000) - Math.E) < 0.001, '大 n 应接近 e');
  });

  test('演示内核：面积 1 - cos(t) 在 0 与 π 处正确', () => {
    assertEqual(Demos.areaState(0).area, 0);
    assert(Math.abs(Demos.areaState(1).area - 2) < 1e-9, 'π 处面积应为 2');

    let previous = 0;
    for (let p = 0; p <= 1; p += 0.1) {
      const area = Demos.areaState(p).area;
      assert(area >= previous - 1e-9, '面积应单调不减');
      previous = area;
    }
  });

  test('演示内核：Σ1/k² 部分和单调递增且不超过 π²/6', () => {
    const state = Demos.seriesState(24);
    let previous = 0;
    state.values.forEach((row) => {
      assert(row.sum > previous, '部分和应递增');
      assert(row.sum <= state.limit + 1e-12, '部分和不应越过极限');
      previous = row.sum;
    });
    assert(Math.abs(state.values[23].sum - state.limit) < 0.05, '24 项应接近 π²/6');
    assertEqual(state.count, 24);
  });

  test('演示内核：frameState 按 id 分派', () => {
    assert(Demos.frameState('limit', 0.5).delta > 0);
    assertEqual(Demos.frameState('sequence', 0).current.n, 1);
    assert(Demos.frameState('area', 1).area > 1.9);
    assertEqual(Demos.frameState('series', 1).count, 24);
    assertEqual(Demos.frameState('unknown', 0.5), null);
  });
})();
