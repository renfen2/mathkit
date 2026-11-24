/**
 * MatrixOpsAdapter（本地 mock 实现）
 *
 * 这是业务代码与矩阵底层之间唯一的接口层。业务层只调用：
 *   rref(matrix)        -> { matrix, pivots, steps }
 *   rank(matrix)        -> number
 *   nullSpace(matrix)   -> { basis: Vector[], dim }
 *   columnSpace(matrix) -> { basis: Vector[], dim }
 *   matVec(matrix, v)   -> { vector }
 *
 * 以后接入同伴的矩阵模块时，只需要替换本文件里的实现；
 * 前提是对方能提供主元位置和消元步骤。若不能，就需要在适配器层补步骤记录。
 *
 * 注意：
 * - 这里不实现加减、行列式、逆矩阵等底层算法；
 * - matVec 是本地 mock 的乘法，仅用于代回验证与后续模块；
 * - 只实现本阶段需要的 RREF、秩、零空间、列空间、矩阵乘向量；
 * - 步骤由消元过程实时记录，不从最终结果反推。
 */
(function (HA) {
  'use strict';

  const { Fraction, Matrix, Vector, Steps } = HA;

  function assertMatrix(matrix) {
    if (!(matrix instanceof Matrix)) throw new TypeError('矩阵操作需要 Matrix');
  }

  function rref(input) {
    assertMatrix(input);

    const rows = input.toRows();
    const rowCount = rows.length;
    const colCount = rows[0].length;

    const steps = [];
    const pivots = [];
    let pivotRow = 0;

    const snapshot = () => new Matrix(rows);
    const record = (title, operation, before, after, explanation) => {
      steps.push(Steps.createStep({ title, operation, before, after, explanation }));
    };

    for (let col = 0; col < colCount && pivotRow < rowCount; col += 1) {
      // 1. 在当前列、当前行及以下找第一个非零元作为主元。
      let sourceRow = -1;
      for (let row = pivotRow; row < rowCount; row += 1) {
        if (!rows[row][col].isZero()) {
          sourceRow = row;
          break;
        }
      }
      if (sourceRow === -1) continue; // 整列为 0，该列是自由变量列。

      // 2. 必要时交换行，让主元就位。
      if (sourceRow !== pivotRow) {
        const before = snapshot();
        const temporary = rows[pivotRow];
        rows[pivotRow] = rows[sourceRow];
        rows[sourceRow] = temporary;
        record(
          '交换行',
          { type: Steps.types.SWAP, r1: pivotRow, r2: sourceRow },
          before,
          snapshot(),
          `交换第 ${pivotRow + 1} 行与第 ${sourceRow + 1} 行，使主元落在当前行。`,
        );
      }

      // 3. 记录主元位置（此步不改变矩阵）。
      const pivot = rows[pivotRow][col];
      const pivotSnapshot = snapshot();
      record(
        '选主元',
        { type: Steps.types.PIVOT, row: pivotRow, col, value: pivot },
        pivotSnapshot,
        pivotSnapshot,
        `第 ${col + 1} 列的第 ${pivotRow + 1} 行被选为主元，值为 ${pivot.toString()}。`,
      );

      // 4. 主元化为 1。
      if (!pivot.isOne()) {
        const before = snapshot();
        const factor = pivot.inv();
        rows[pivotRow] = rows[pivotRow].map((value) => value.mul(factor));
        record(
          '行倍乘',
          { type: Steps.types.SCALE, row: pivotRow, factor },
          before,
          snapshot(),
          `第 ${pivotRow + 1} 行乘以 ${factor.toString()}，使主元化为 1。`,
        );
      }

      // 5. 用主元行消去该列其余所有行，直接得到行最简形。
      for (let row = 0; row < rowCount; row += 1) {
        if (row === pivotRow) continue;

        const factor = rows[row][col];
        if (factor.isZero()) continue;

        const before = snapshot();
        rows[row] = rows[row].map((value, index) =>
          value.sub(rows[pivotRow][index].mul(factor)));
        const action = factor.n > 0n ? '减去' : '加上';
        const magnitude = factor.abs();
        record(
          '行相加',
          {
            type: Steps.types.ADD_ROWS,
            target: row,
            source: pivotRow,
            factor: factor.neg(),
          },
          before,
          snapshot(),
          `第 ${row + 1} 行${action}第 ${pivotRow + 1} 行的 ${magnitude.toString()} 倍。`,
        );
      }

      pivots.push(col);
      pivotRow += 1;
    }

    return { matrix: snapshot(), pivots, steps };
  }

  function rank(matrix) {
    return rref(matrix).pivots.length;
  }

  function nullSpace(input) {
    assertMatrix(input);

    const { matrix, pivots } = rref(input);
    const pivotSet = new Set(pivots);
    const freeColumns = [];

    for (let col = 0; col < matrix.cols; col += 1) {
      if (!pivotSet.has(col)) freeColumns.push(col);
    }

    // 每个自由变量取 1，其余自由变量取 0；主元变量由 RREF 反解。
    const basis = freeColumns.map((freeCol) => {
      const entries = Array.from({ length: matrix.cols }, () => Fraction.ZERO);
      entries[freeCol] = Fraction.ONE;
      pivots.forEach((pivotCol, pivotIndex) => {
        entries[pivotCol] = matrix.get(pivotIndex, freeCol).neg();
      });
      return new Vector(entries);
    });

    return { basis, dim: basis.length };
  }

  function columnSpace(input) {
    assertMatrix(input);

    const { pivots } = rref(input);
    const rows = input.toRows();

    // 列空间的一组基取原矩阵的主元列。基不唯一，这是一组方便验证的选择。
    const basis = pivots.map((col) => new Vector(rows.map((row) => row[col])));
    return { basis, dim: basis.length };
  }

  function matVec(input, vector) {
    assertMatrix(input);
    if (!(vector instanceof Vector)) throw new TypeError('matVec 需要 Vector');
    if (input.cols !== vector.length) {
      throw new RangeError(`矩阵有 ${input.cols} 列，但向量有 ${vector.length} 维`);
    }

    const entries = [];
    for (let row = 0; row < input.rows; row += 1) {
      let sum = Fraction.ZERO;
      for (let col = 0; col < input.cols; col += 1) {
        sum = sum.add(input.get(row, col).mul(vector.get(col)));
      }
      entries.push(sum);
    }

    return { vector: new Vector(entries) };
  }

  const MatrixOps = Object.freeze({ rref, rank, nullSpace, columnSpace, matVec });

  HA.MatrixOps = MatrixOps;
  HA.MatrixOpsInfo = Object.freeze({
    name: '本地 mock 适配器',
    version: '0.2.0',
    replaceable: true,
  });
})(window.HA = window.HA || {});
