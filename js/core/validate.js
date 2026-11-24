/**
 * 输入解析与校验：把系数表格转成增广矩阵。
 *
 * 约定：
 * - 每行是一个方程，前 n 列是 x1..xn 的系数，最后一列是等号右侧的常数；
 * - 空格子按 0 处理；
 * - 支持整数与分数，如 3、-2、1/2；
 * - 错误带上 0 基的 row/column，便于界面定位到具体格子。
 */
(function (HA) {
  'use strict';

  const { Fraction, Matrix } = HA;

  class InputError extends Error {
    constructor(message, details = {}) {
      super(message);
      this.name = 'InputError';
      this.row = details.row;
      this.column = details.column;
    }
  }

  function normalizeCellValue(value) {
    return String(value == null ? '' : value)
      .trim()
      .replace(/[−–—]/g, '-')
      .replace(/／/g, '/');
  }

  function parseCellValue(rawValue, label, details) {
    const text = normalizeCellValue(rawValue);
    if (text === '') return Fraction.ZERO;

    try {
      return Fraction.parse(text);
    } catch (error) {
      throw new InputError(
        `${label}无法识别：“${text}”。`
        + '请填入整数或分数，例如 3、-2、1/2；留空表示 0。',
        details,
      );
    }
  }

  function parseCoefficientGrid(rawRows, variableCount) {
    if (!Number.isInteger(variableCount) || variableCount < 1) {
      throw new InputError('未知量个数至少为 1。');
    }
    if (!Array.isArray(rawRows) || rawRows.length === 0) {
      throw new InputError('至少需要一个方程。');
    }

    const width = variableCount + 1;
    const rows = rawRows.map((rawRow, rowIndex) => {
      if (!Array.isArray(rawRow) || rawRow.length !== width) {
        throw new InputError(
          `第 ${rowIndex + 1} 个方程的格子数量不正确，应有 ${width} 个数字。`,
        );
      }

      return rawRow.map((rawValue, columnIndex) => {
        const location = columnIndex < variableCount
          ? `x${columnIndex + 1} 的系数`
          : '等号右侧的常数项';
        return parseCellValue(
          rawValue,
          `第 ${rowIndex + 1} 个方程的${location}`,
          { row: rowIndex, column: columnIndex },
        );
      });
    });

    return {
      matrix: new Matrix(rows),
      variableCount,
    };
  }

  HA.Validate = Object.freeze({ InputError, parseCoefficientGrid });
})(window.HA = window.HA || {});
