(function () {
  'use strict';

  const { Matrix } = window.HA;
  const { analyzeSystem } = window.HA.SystemSolver;
  const { test, assert, assertEqual, assertThrows } = window.Test;

  test('唯一解：3 个方程 3 个变量', () => {
    const matrix = Matrix.fromRows([
      [2, 1, -1, 8],
      [-3, -1, 2, -11],
      [-2, 1, 2, -3],
    ]);
    const result = analyzeSystem(matrix);

    assertEqual(result.status, 'unique');
    assertEqual(result.variableCount, 3);
    assertEqual(result.rank, 3);
    assertEqual(result.augmentedRank, 3);
    assertEqual(result.solution.toString(), '(2, 3, -1)');
    assert(result.verification.passed, '代回验证应通过');
  });

  test('无解：增广矩阵秩大于系数矩阵秩', () => {
    const matrix = Matrix.fromRows([
      [1, 2, 3, 4],
      [2, 4, 6, 9],
    ]);
    const result = analyzeSystem(matrix);

    assertEqual(result.status, 'none');
    assertEqual(result.rank, 1);
    assertEqual(result.augmentedRank, 2);
    assertEqual(result.contradiction.row, 1);
    assertEqual(result.contradiction.value.toString(), '1');
    assertEqual(result.verification.kind, 'none');
    assertEqual(result.verification.messages.length, 2);
  });

  test('无穷多解：参数化通解与零空间基', () => {
    const matrix = Matrix.fromRows([
      [1, 2, 0, 3],
      [0, 1, 1, 2],
    ]);
    const result = analyzeSystem(matrix);

    assertEqual(result.status, 'infinite');
    assertEqual(result.rank, 2);
    assertEqual(result.freeVariableCount, 1);
    assertEqual(result.particular.toString(), '(-1, 2, 0)');
    assertEqual(result.nullBasis.length, 1);
    assertEqual(result.nullBasis[0].toString(), '(2, -1, 1)');

    assertEqual(result.components[0].constant.toString(), '-1');
    assertEqual(result.components[0].terms[0].coefficient.toString(), '2');
    assertEqual(result.components[1].constant.toString(), '2');
    assertEqual(result.components[1].terms[0].coefficient.toString(), '-1');
    assert(result.components[2].isFree);
    assert(result.verification.passed, '无穷多解的验证应通过');
  });

  test('分数系数：解仍为精确分数', () => {
    const matrix = Matrix.fromRows([
      ['1/2', '1/3', 1],
      ['1/4', '-1/3', 0],
    ]);
    const result = analyzeSystem(matrix);

    assertEqual(result.status, 'unique');
    assertEqual(result.solution.toString(), '(4/3, 1)');
    assert(result.verification.passed);
  });

  test('齐次方程组：特解为零，验证仍通过', () => {
    const matrix = Matrix.fromRows([
      [1, 2, 0, 0],
      [0, 0, 1, 0],
    ]);
    const result = analyzeSystem(matrix);

    assertEqual(result.status, 'infinite');
    assertEqual(result.particular.toString(), '(0, 0, 0)');
    assertEqual(result.nullBasis[0].toString(), '(-2, 1, 0)');
    assert(result.verification.passed);
  });

  test('零矩阵：秩为 0，所有变量都是自由变量', () => {
    const matrix = Matrix.fromRows([
      [0, 0, 0],
      [0, 0, 0],
    ]);
    const result = analyzeSystem(matrix);

    assertEqual(result.status, 'infinite');
    assertEqual(result.rank, 0);
    assertEqual(result.augmentedRank, 0);
    assertEqual(result.freeVariableCount, 2);
    assertEqual(result.particular.toString(), '(0, 0)');
    assertEqual(result.steps.length, 0);
    assert(result.components[0].isFree);
    assert(result.components[1].isFree);
    assert(result.verification.passed);
  });

  test('单变量方程：唯一解', () => {
    const matrix = Matrix.fromRows([[2, 4]]);
    const result = analyzeSystem(matrix);

    assertEqual(result.status, 'unique');
    assertEqual(result.solution.toString(), '(2)');
    assert(result.verification.passed);
  });

  test('分析过程不修改原增广矩阵', () => {
    const original = Matrix.fromRows([[1, 2, 3], [4, 5, 6]]);
    const snapshot = Matrix.fromRows([[1, 2, 3], [4, 5, 6]]);
    analyzeSystem(original);
    assert(original.equals(snapshot));
  });

  test('非法输入会被拒绝', () => {
    assertThrows(() => analyzeSystem([[1, 2]]), '二维数组不是 Matrix');
    assertThrows(() => analyzeSystem(Matrix.fromRows([[1]])), '只有常数列应报错');
  });
})();
