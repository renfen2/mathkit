/**
 * Step：记录一次初等行变换的前后状态，供界面按顺序展示。
 *
 * operation 使用结构化字段（0 基行号），而不是一段描述字符串，
 * 这样步骤既能渲染，也能在测试中回放验证。
 */
(function (HA) {
  'use strict';

  const { Fraction, Matrix } = HA;

  const StepTypes = Object.freeze({
    PIVOT: 'pivot',
    SWAP: 'swap',
    SCALE: 'scale',
    ADD_ROWS: 'addRows',
  });

  function assertIndex(value, size, name) {
    if (!Number.isInteger(value) || value < 0 || value >= size) {
      throw new RangeError(`${name} 下标越界：${value}`);
    }
  }

  function createStep({ title, operation, before, after, explanation }) {
    if (!(before instanceof Matrix) || !(after instanceof Matrix)) {
      throw new TypeError('步骤的 before/after 必须是 Matrix');
    }
    if (!operation || typeof operation.type !== 'string') {
      throw new TypeError('步骤必须包含 operation.type');
    }

    return Object.freeze({
      title: String(title),
      operation: Object.freeze({ ...operation }),
      before,
      after,
      explanation: String(explanation),
    });
  }

  /**
   * 按 operation 对矩阵执行一次行变换，返回新矩阵。
   * addRows 的语义是：target 行 += factor × source 行。
   * 该函数只用于步骤回放与测试，不参与实际消元。
   */
  function apply(matrix, operation) {
    if (!(matrix instanceof Matrix)) throw new TypeError('apply 需要 Matrix');
    if (!operation || typeof operation.type !== 'string') {
      throw new TypeError('缺少 operation.type');
    }

    const rows = matrix.toRows();

    switch (operation.type) {
      case StepTypes.PIVOT:
        return matrix;

      case StepTypes.SWAP: {
        assertIndex(operation.r1, rows.length, 'r1');
        assertIndex(operation.r2, rows.length, 'r2');
        const temporary = rows[operation.r1];
        rows[operation.r1] = rows[operation.r2];
        rows[operation.r2] = temporary;
        return new Matrix(rows);
      }

      case StepTypes.SCALE: {
        assertIndex(operation.row, rows.length, 'row');
        if (!(operation.factor instanceof Fraction) || operation.factor.isZero()) {
          throw new RangeError('行倍乘的倍数必须是非零 Fraction');
        }
        rows[operation.row] = rows[operation.row].map((value) => value.mul(operation.factor));
        return new Matrix(rows);
      }

      case StepTypes.ADD_ROWS: {
        assertIndex(operation.target, rows.length, 'target');
        assertIndex(operation.source, rows.length, 'source');
        if (!(operation.factor instanceof Fraction)) {
          throw new TypeError('行相加的 factor 必须是 Fraction');
        }
        rows[operation.target] = rows[operation.target].map((value, col) =>
          value.add(rows[operation.source][col].mul(operation.factor)));
        return new Matrix(rows);
      }

      default:
        throw new RangeError(`未知的步骤类型：${operation.type}`);
    }
  }

  HA.Steps = Object.freeze({ types: StepTypes, createStep, apply });
  HA.StepTypes = StepTypes;
})(window.HA = window.HA || {});
