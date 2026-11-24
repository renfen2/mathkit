(function () {
  'use strict';

  const { Fraction, Matrix, Vector } = window.HA;
  const { test, assert, assertEqual, assertThrows } = window.Test;

  test('Matrix：维度与取值', () => {
    const matrix = Matrix.fromRows([[1, 2, 3], [4, 5, 6]]);
    assertEqual(matrix.rows, 2);
    assertEqual(matrix.cols, 3);
    assertEqual(matrix.get(1, 2).toString(), '6');
    assertThrows(() => matrix.get(2, 0), '行下标越界应报错');
    assertThrows(() => matrix.get(0, 3), '列下标越界应报错');
  });

  test('Matrix：fromRows 支持分数与负数', () => {
    const matrix = Matrix.fromRows([['1/2', '-3'], [0, '4/6']]);
    assertEqual(matrix.get(0, 0).toString(), '1/2');
    assertEqual(matrix.get(0, 1).toString(), '-3');
    assertEqual(matrix.get(1, 1).toString(), '2/3');
  });

  test('Matrix：equals 与不可变性', () => {
    const a = Matrix.fromRows([[1, 2], [3, 4]]);
    const b = Matrix.fromRows([[1, 2], [3, 4]]);
    assert(a.equals(b));

    const copy = a.toRows();
    copy[0][0] = Fraction.from(9);
    assertEqual(a.get(0, 0).toString(), '1');

    assert(!a.equals(Matrix.fromRows([[1, 2], [3, 5]])));
    assert(!a.equals(Matrix.fromRows([[1, 2]])));
    assert(!a.equals('not a matrix'));
  });

  test('Matrix：行列不一致或空矩阵会报错', () => {
    assertThrows(() => Matrix.fromRows([[1, 2], [3]]), '行长度不一致应报错');
    assertThrows(() => Matrix.fromRows([]), '空矩阵应报错');
    assertThrows(() => Matrix.fromRows([[]]), '空列应报错');
    assertThrows(() => Matrix.fromRows('x'), '非数组应报错');
  });

  test('Vector：维度、取值与相等', () => {
    const vector = Vector.fromArray(['1/2', 0, -3]);
    assertEqual(vector.length, 3);
    assertEqual(vector.get(0).toString(), '1/2');
    assertEqual(vector.toString(), '(1/2, 0, -3)');
    assert(vector.equals(Vector.fromArray(['1/2', 0, -3])));
    assert(!vector.equals(Vector.fromArray([1, 0, -3])));
    assertThrows(() => vector.get(3), '下标越界应报错');
  });
})();
