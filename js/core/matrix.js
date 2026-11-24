/**
 * Matrix / Vector：不可变的基础值对象。
 *
 * 这里只负责“装数据”和取元素，不实现矩阵运算。
 * 行列下标在内部一律从 0 开始，界面展示时再转成从 1 开始。
 */
(function (HA) {
  'use strict';

  const { Fraction } = HA;

  class Matrix {
    constructor(rows) {
      if (!Array.isArray(rows) || rows.length === 0) {
        throw new TypeError('矩阵至少需要一行');
      }

      const cols = rows[0].length;
      if (!Number.isInteger(cols) || cols === 0) {
        throw new TypeError('矩阵至少需要一列');
      }

      const frozenRows = rows.map((row, rowIndex) => {
        if (!Array.isArray(row) || row.length !== cols) {
          throw new TypeError(`第 ${rowIndex + 1} 行与第一行的列数不一致`);
        }
        const copy = row.slice();
        copy.forEach((value, colIndex) => {
          if (!(value instanceof Fraction)) {
            throw new TypeError(`第 ${rowIndex + 1} 行第 ${colIndex + 1} 列不是 Fraction`);
          }
        });
        return Object.freeze(copy);
      });

      this.rows = frozenRows.length;
      this.cols = cols;
      this._rows = Object.freeze(frozenRows);
      Object.freeze(this);
    }

    static fromRows(rawRows) {
      if (!Array.isArray(rawRows)) throw new TypeError('矩阵必须是二维数组');
      return new Matrix(rawRows.map((row) => {
        if (!Array.isArray(row)) throw new TypeError('矩阵的每一行都必须是数组');
        return row.map((value) => Fraction.from(value));
      }));
    }

    get(row, col) {
      if (!Number.isInteger(row) || row < 0 || row >= this.rows) {
        throw new RangeError(`行下标越界：${row}`);
      }
      if (!Number.isInteger(col) || col < 0 || col >= this.cols) {
        throw new RangeError(`列下标越界：${col}`);
      }
      return this._rows[row][col];
    }

    /** 返回二维数组的副本，供适配器边界或渲染层使用；业务层不要借此直接改矩阵。 */
    toRows() {
      return this._rows.map((row) => row.slice());
    }

    equals(other) {
      if (!(other instanceof Matrix)) return false;
      if (this.rows !== other.rows || this.cols !== other.cols) return false;
      for (let row = 0; row < this.rows; row += 1) {
        for (let col = 0; col < this.cols; col += 1) {
          if (!this._rows[row][col].equals(other._rows[row][col])) return false;
        }
      }
      return true;
    }

    clone() {
      return new Matrix(this._rows);
    }

    toString() {
      return this._rows
        .map((row) => row.map((value) => value.toString()).join(' '))
        .join('\n');
    }
  }

  class Vector {
    constructor(entries) {
      if (!Array.isArray(entries) || entries.length === 0) {
        throw new TypeError('向量至少需要一个分量');
      }
      entries.forEach((value, index) => {
        if (!(value instanceof Fraction)) {
          throw new TypeError(`第 ${index + 1} 个分量不是 Fraction`);
        }
      });

      this.length = entries.length;
      this._entries = Object.freeze(entries.slice());
      Object.freeze(this);
    }

    static fromArray(rawEntries) {
      if (!Array.isArray(rawEntries)) throw new TypeError('向量必须是一维数组');
      return new Vector(rawEntries.map((value) => Fraction.from(value)));
    }

    get(index) {
      if (!Number.isInteger(index) || index < 0 || index >= this.length) {
        throw new RangeError(`向量下标越界：${index}`);
      }
      return this._entries[index];
    }

    toArray() {
      return this._entries.slice();
    }

    equals(other) {
      if (!(other instanceof Vector) || other.length !== this.length) return false;
      return this._entries.every((value, index) => value.equals(other._entries[index]));
    }

    toString() {
      return `(${this._entries.map((value) => value.toString()).join(', ')})`;
    }
  }

  HA.Matrix = Matrix;
  HA.Vector = Vector;
})(window.HA = window.HA || {});
