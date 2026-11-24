(function () {
  'use strict';

  const { parseCoefficientGrid, InputError } = window.HA.Validate;
  const { test, assert, assertEqual, assertThrows } = window.Test;

  test('系数表格：空格子默认按 0 处理', () => {
    const parsed = parseCoefficientGrid([
      ['', '', ''],
      ['1', '', '2'],
    ], 2);

    assertEqual(parsed.variableCount, 2);
    assertEqual(parsed.matrix.rows, 2);
    assertEqual(parsed.matrix.cols, 3);
    assertEqual(parsed.matrix.get(0, 0).toString(), '0');
    assertEqual(parsed.matrix.get(0, 1).toString(), '0');
    assertEqual(parsed.matrix.get(0, 2).toString(), '0');
    assertEqual(parsed.matrix.get(1, 0).toString(), '1');
    assertEqual(parsed.matrix.get(1, 1).toString(), '0');
    assertEqual(parsed.matrix.get(1, 2).toString(), '2');
  });

  test('系数表格：分数与全角符号', () => {
    const parsed = parseCoefficientGrid([
      ['1／2', '−3/4', '0'],
    ], 2);

    assertEqual(parsed.matrix.get(0, 0).toString(), '1/2');
    assertEqual(parsed.matrix.get(0, 1).toString(), '-3/4');
    assertEqual(parsed.matrix.get(0, 2).toString(), '0');
  });

  test('系数表格：单变量与行列维度', () => {
    const parsed = parseCoefficientGrid([
      ['', '4'],
      ['2', ''],
    ], 1);

    assertEqual(parsed.variableCount, 1);
    assertEqual(parsed.matrix.rows, 2);
    assertEqual(parsed.matrix.cols, 2);
    assertEqual(parsed.matrix.get(0, 0).toString(), '0');
    assertEqual(parsed.matrix.get(0, 1).toString(), '4');
    assertEqual(parsed.matrix.get(1, 0).toString(), '2');
    assertEqual(parsed.matrix.get(1, 1).toString(), '0');
  });

  test('系数表格：非法系数会定位到行和列', () => {
    const error = assertThrows(() => parseCoefficientGrid([
      ['1', 'x', '3'],
    ], 2));

    assert(error instanceof InputError);
    assertEqual(error.row, 0);
    assertEqual(error.column, 1);
    assert(error.message.includes('第 1 个方程'));
    assert(error.message.includes('x2 的系数'));
    assert(error.message.includes('x'));
  });

  test('系数表格：非法常数项会指出右侧位置', () => {
    const error = assertThrows(() => parseCoefficientGrid([
      ['1', '2', 'abc'],
    ], 2));

    assert(error instanceof InputError);
    assertEqual(error.row, 0);
    assertEqual(error.column, 2);
    assert(error.message.includes('等号右侧的常数项'));
  });

  test('系数表格：行列数量不正确会报错', () => {
    assertThrows(() => parseCoefficientGrid([], 2), '没有方程');
    assertThrows(() => parseCoefficientGrid([['1', '2']], 2), '少一列常数项');
    assertThrows(() => parseCoefficientGrid([['1', '2', '3', '4']], 2), '多一列');
  });

  test('系数表格：未知量个数非法会报错', () => {
    assertThrows(() => parseCoefficientGrid([['', '']], 0));
    assertThrows(() => parseCoefficientGrid([['', '']], 1.5));
  });

  test('系数表格：全部空白生成零矩阵', () => {
    const parsed = parseCoefficientGrid([
      ['', '', ''],
      ['', '', ''],
    ], 2);

    for (let row = 0; row < parsed.matrix.rows; row += 1) {
      for (let col = 0; col < parsed.matrix.cols; col += 1) {
        assert(parsed.matrix.get(row, col).isZero());
      }
    }
  });
})();
