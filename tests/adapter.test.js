(function () {
  'use strict';

  const { Fraction, Matrix, Vector, MatrixOps, Steps } = window.HA;
  const { test, assert, assertEqual, assertThrows } = window.Test;

  /**
   * 测试专用：按定义计算 A·v，用来独立核对零空间基。
   * 业务代码不要这样直接操作矩阵，阶段 3 会改用适配器的 matVec。
   */
  function multiply(matrix, vector) {
    const result = [];
    for (let row = 0; row < matrix.rows; row += 1) {
      let sum = Fraction.ZERO;
      for (let col = 0; col < matrix.cols; col += 1) {
        sum = sum.add(matrix.get(row, col).mul(vector.get(col)));
      }
      result.push(sum);
    }
    return result;
  }

  /** 把记录的初等行变换依次作用到原矩阵，验证步骤与最终结果一致。 */
  function expectStepReplay(original) {
    const { matrix, steps } = MatrixOps.rref(original);

    assert(steps.length > 0, '应记录步骤');
    assert(steps[0].before.equals(original), '第一步 before 应等于原矩阵');

    let current = original;
    steps.forEach((step, index) => {
      assert(step.before.equals(current), `第 ${index + 1} 步 before 与当前矩阵不一致`);
      current = Steps.apply(current, step.operation);
      assert(step.after.equals(current), `第 ${index + 1} 步 after 与回放结果不一致`);
    });

    assert(current.equals(matrix), '全部步骤回放后应得到最终 RREF');
    return { matrix, steps };
  }

  test('rref：可逆 3×3 化为单位阵', () => {
    const original = Matrix.fromRows([
      [2, 1, -1],
      [-3, -1, 2],
      [-2, 1, 2],
    ]);
    const { matrix, pivots } = MatrixOps.rref(original);
    assert(matrix.equals(Matrix.fromRows([[1, 0, 0], [0, 1, 0], [0, 0, 1]])));
    assertEqual(pivots.join(','), '0,1,2');
  });

  test('rref：记录交换行、行倍乘、行相加', () => {
    const { steps } = MatrixOps.rref(Matrix.fromRows([
      [0, 1, 2],
      [1, 0, 3],
      [2, 1, 1],
    ]));
    const titles = steps.map((step) => step.title);
    assert(titles.includes('交换行'), '应记录交换行');
    assert(titles.includes('行倍乘'), '应记录行倍乘');
    assert(titles.includes('行相加'), '应记录行相加');
  });

  [
    { label: '秩 2 的 3×3 矩阵', rows: [[1, 2, -1], [2, 4, 0], [3, 6, 5]] },
    { label: '需要换行的矩阵', rows: [[0, 1, 2], [1, 0, 3], [2, 1, 1]] },
    { label: '2×2 矩阵', rows: [[2, 4], [1, 3]] },
    { label: '含矛盾行的增广矩阵', rows: [[1, 2, 3], [2, 4, 7]] },
    { label: '分数矩阵', rows: [['1/2', '1/3'], ['1/4', '1/6']] },
  ].forEach(({ label, rows }) => {
    test(`步骤回放：${label}`, () => {
      expectStepReplay(Matrix.fromRows(rows));
    });
  });

  test('rank：不可逆矩阵的秩', () => {
    const matrix = Matrix.fromRows([[1, 2, 3], [2, 4, 6], [1, 1, 1]]);
    assertEqual(MatrixOps.rank(matrix), 2);
  });

  test('nullSpace：基向量满足 Av = 0，且 rank + nullity = n', () => {
    const matrix = Matrix.fromRows([[1, 2, 0, 1], [0, 0, 1, 3]]);
    const { basis, dim } = MatrixOps.nullSpace(matrix);

    assertEqual(dim, 2);
    assertEqual(MatrixOps.rank(matrix) + dim, matrix.cols);
    assertEqual(basis[0].toString(), '(-2, 1, 0, 0)');
    assertEqual(basis[1].toString(), '(-1, 0, -3, 1)');

    basis.forEach((vector, vectorIndex) => {
      const product = multiply(matrix, vector);
      product.forEach((value, rowIndex) => {
        assert(
          value.isZero(),
          `第 ${vectorIndex + 1} 个基向量代入第 ${rowIndex + 1} 行不为 0`,
        );
      });
    });
  });

  test('nullSpace：零矩阵的零空间是整个空间', () => {
    const zero = Matrix.fromRows([[0, 0], [0, 0], [0, 0]]);
    const { basis, dim } = MatrixOps.nullSpace(zero);
    assertEqual(MatrixOps.rank(zero), 0);
    assertEqual(dim, 2);
    assert(basis[0].equals(Vector.fromArray([1, 0])));
    assert(basis[1].equals(Vector.fromArray([0, 1])));
    assertEqual(MatrixOps.columnSpace(zero).dim, 0);
    assertEqual(MatrixOps.rref(zero).steps.length, 0);
  });

  test('columnSpace：主元列构成一组基', () => {
    const matrix = Matrix.fromRows([[1, 2, 0, 1], [0, 0, 1, 3]]);
    const { basis, dim } = MatrixOps.columnSpace(matrix);
    assertEqual(dim, MatrixOps.rank(matrix));
    assert(basis[0].equals(Vector.fromArray([1, 0])));
    assert(basis[1].equals(Vector.fromArray([0, 1])));
  });

  test('rref：不修改传入的原矩阵', () => {
    const original = Matrix.fromRows([[1, 2], [3, 4]]);
    const snapshot = Matrix.fromRows([[1, 2], [3, 4]]);
    MatrixOps.rref(original);
    assert(original.equals(snapshot));
  });

  test('增广矩阵：矛盾行化为 0 0 1', () => {
    const augmented = Matrix.fromRows([[1, 2, 3], [2, 4, 7]]);
    const { matrix, pivots } = MatrixOps.rref(augmented);
    assertEqual(pivots.join(','), '0,2');
    assert(matrix.get(1, 0).isZero());
    assert(matrix.get(1, 1).isZero());
    assert(matrix.get(1, 2).isOne());
  });

  test('分数矩阵：RREF 保持精确', () => {
    const matrix = Matrix.fromRows([['1/2', '1/3'], ['1/4', '1/6']]);
    const { matrix: result, pivots } = MatrixOps.rref(matrix);
    assertEqual(MatrixOps.rank(matrix), 1);
    assertEqual(pivots.join(','), '0');
    assertEqual(result.get(0, 0).toString(), '1');
    assertEqual(result.get(0, 1).toString(), '2/3');
    assertEqual(result.get(1, 0).toString(), '0');
    assertEqual(result.get(1, 1).toString(), '0');
  });

  test('适配器：拒绝非 Matrix 输入', () => {
    assertThrows(() => MatrixOps.rref([[1, 2]]), '应拒绝二维数组');
    assertThrows(() => MatrixOps.rank('x'), '应拒绝字符串');
  });

  test('Step：结构包含标题、操作、前后矩阵和说明', () => {
    const { steps } = MatrixOps.rref(Matrix.fromRows([[2, 4], [1, 3]]));
    const step = steps[0];

    assert(typeof step.title === 'string' && step.title.length > 0, '缺少标题');
    assert(step.operation && typeof step.operation.type === 'string', '缺少操作类型');
    assert(step.before instanceof Matrix, 'before 不是 Matrix');
    assert(step.after instanceof Matrix, 'after 不是 Matrix');
    assert(typeof step.explanation === 'string' && step.explanation.length > 0, '缺少说明');
  });

  test('Steps.apply：未知操作类型会报错', () => {
    const matrix = Matrix.fromRows([[1]]);
    assertThrows(() => Steps.apply(matrix, { type: 'unknown' }), '未知操作应报错');
  });
})();
