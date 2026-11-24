/**
 * 线性方程组的上层业务逻辑。
 *
 * 判定依据（增广矩阵 [A|b]）：
 * - rank([A|b]) > rank(A)  -> 无解；
 * - rank(A) = 变量数        -> 唯一解；
 * - rank(A) < 变量数        -> 无穷多解，自由变量数 = 变量数 - rank(A)。
 *
 * 这里不直接操作二维数组，也不实现消元；所有矩阵能力都走 MatrixOps。
 * 唯一的“结构操作”是把增广矩阵拆成系数矩阵和常数向量，用于代回验证。
 */
(function (HA) {
  'use strict';

  const { Fraction, Matrix, Vector, MatrixOps } = HA;

  function splitAugmented(augmented, variableCount) {
    const rows = augmented.toRows();
    return {
      coefficients: new Matrix(rows.map((row) => row.slice(0, variableCount))),
      constants: new Vector(rows.map((row) => row[variableCount])),
    };
  }

  function buildPivotRowMap(pivots) {
    const map = new Map();
    pivots.forEach((column, row) => map.set(column, row));
    return map;
  }

  function buildGeneralComponents(reduced, pivots, freeColumns, variableCount) {
    const pivotRowMap = buildPivotRowMap(pivots);
    const parameterIndexMap = new Map(
      freeColumns.map((column, index) => [column, index]),
    );

    const components = [];
    for (let variable = 0; variable < variableCount; variable += 1) {
      const freeIndex = parameterIndexMap.get(variable);

      if (freeIndex !== undefined) {
        components.push({
          variable,
          isFree: true,
          constant: Fraction.ZERO,
          terms: [{ paramIndex: freeIndex, coefficient: Fraction.ONE }],
        });
        continue;
      }

      const row = pivotRowMap.get(variable);
      const constant = reduced.get(row, variableCount);
      const terms = freeColumns
        .map((freeColumn, paramIndex) => ({
          paramIndex,
          coefficient: reduced.get(row, freeColumn).neg(),
        }))
        .filter((term) => !term.coefficient.isZero());

      components.push({ variable, isFree: false, constant, terms });
    }

    return components;
  }

  function analyzeUnique(augmented, base) {
    const { variableCount, reduced, pivots } = base;
    const pivotRowMap = buildPivotRowMap(pivots);

    const entries = Array.from({ length: variableCount }, (_, variable) =>
      reduced.get(pivotRowMap.get(variable), variableCount));
    const solution = new Vector(entries);

    const { coefficients, constants } = splitAugmented(augmented, variableCount);
    const product = MatrixOps.matVec(coefficients, solution).vector;
    const passed = product.equals(constants);

    return {
      ...base,
      status: 'unique',
      freeVariableCount: 0,
      solution,
      verification: {
        kind: 'unique',
        passed,
        product,
        constants,
        message: passed
          ? '将解代回原方程，A·x 与常数项 b 完全一致。'
          : '代回验证未通过，请检查矩阵适配器的乘法实现。',
      },
    };
  }

  function analyzeNone(base) {
    const { variableCount, reduced, pivots, rank, augmentedRank } = base;
    const contradictionRow = pivots.indexOf(variableCount);
    if (contradictionRow === -1) {
      throw new Error('方程组不相容，但在行最简形中未找到矛盾行。');
    }
    const contradictionValue = reduced.get(contradictionRow, variableCount);

    return {
      ...base,
      status: 'none',
      freeVariableCount: variableCount - rank,
      contradiction: {
        row: contradictionRow,
        value: contradictionValue,
      },
      verification: {
        kind: 'none',
        messages: [
          `增广矩阵的秩为 ${augmentedRank}，系数矩阵的秩为 ${rank}，两者不相等。`,
          `第 ${contradictionRow + 1} 行对应矛盾方程 0 = ${contradictionValue.toString()}。`,
        ],
      },
    };
  }

  function analyzeInfinite(augmented, base) {
    const { variableCount, equationCount, reduced, pivots, rank } = base;

    const pivotSet = new Set(pivots);
    const freeColumns = [];
    for (let column = 0; column < variableCount; column += 1) {
      if (!pivotSet.has(column)) freeColumns.push(column);
    }

    const particularEntries = Array.from(
      { length: variableCount },
      () => Fraction.ZERO,
    );
    pivots.forEach((column, row) => {
      if (column < variableCount) {
        particularEntries[column] = reduced.get(row, variableCount);
      }
    });
    const particular = new Vector(particularEntries);

    const { coefficients, constants } = splitAugmented(augmented, variableCount);
    const nullSpace = MatrixOps.nullSpace(coefficients);

    if (nullSpace.dim !== freeColumns.length) {
      throw new Error('适配器返回的零空间维数与自由变量数不一致。');
    }

    const product = MatrixOps.matVec(coefficients, particular).vector;
    const basisProducts = nullSpace.basis.map(
      (vector) => MatrixOps.matVec(coefficients, vector).vector,
    );
    const zero = new Vector(
      Array.from({ length: equationCount }, () => Fraction.ZERO),
    );
    const passed = product.equals(constants)
      && basisProducts.every((vector) => vector.equals(zero));

    return {
      ...base,
      status: 'infinite',
      freeVariableCount: variableCount - rank,
      particular,
      nullBasis: nullSpace.basis,
      freeVariables: freeColumns.map((variable, paramIndex) => ({
        variable,
        paramIndex,
      })),
      components: buildGeneralComponents(
        reduced,
        pivots,
        freeColumns,
        variableCount,
      ),
      verification: {
        kind: 'infinite',
        passed,
        product,
        constants,
        basisProducts,
        message: passed
          ? '特解代回得到 b，且每个零空间基向量都使 A·n = 0。'
          : '代回验证未通过，请检查矩阵适配器的零空间或乘法实现。',
      },
    };
  }

  function analyzeSystem(augmented) {
    if (!(augmented instanceof Matrix)) {
      throw new TypeError('analyzeSystem 需要增广矩阵 Matrix');
    }
    if (augmented.cols < 2) {
      throw new RangeError('增广矩阵至少需要一列系数和一列常数项');
    }

    const variableCount = augmented.cols - 1;
    const equationCount = augmented.rows;
    const { matrix: reduced, pivots, steps } = MatrixOps.rref(augmented);

    const coefficientPivots = pivots.filter((column) => column < variableCount);
    const rank = coefficientPivots.length;
    const augmentedRank = pivots.length;

    const base = {
      variableCount,
      equationCount,
      reduced,
      pivots,
      steps,
      rank,
      augmentedRank,
    };

    if (augmentedRank > rank) return analyzeNone(base);
    if (rank === variableCount) return analyzeUnique(augmented, base);
    return analyzeInfinite(augmented, base);
  }

  HA.SystemSolver = Object.freeze({ analyzeSystem });
})(window.HA = window.HA || {});
