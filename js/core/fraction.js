/**
 * Fraction：基于 BigInt 的精确有理数。
 *
 * 约定：
 * - 分母恒为正，负号统一放在分子；
 * - 构造时自动约分，实例不可变；
 * - 所有四则运算返回新的 Fraction，不产生浮点误差。
 */
(function (HA) {
  'use strict';

  function toBigInt(value, label) {
    if (typeof value === 'bigint') return value;
    if (typeof value === 'number') {
      if (!Number.isInteger(value)) throw new TypeError(`${label}必须是整数`);
      return BigInt(value);
    }
    if (typeof value === 'string' && /^[+-]?\d+$/.test(value.trim())) {
      return BigInt(value.trim());
    }
    throw new TypeError(`${label}必须是整数`);
  }

  function gcd(a, b) {
    let x = a < 0n ? -a : a;
    let y = b < 0n ? -b : b;
    while (y !== 0n) {
      const remainder = x % y;
      x = y;
      y = remainder;
    }
    return x;
  }

  class Fraction {
    constructor(numerator, denominator = 1n) {
      const n = toBigInt(numerator, '分子');
      const d = toBigInt(denominator, '分母');
      if (d === 0n) throw new RangeError('分母不能为 0');

      const sign = d < 0n ? -1n : 1n;
      const divisor = gcd(n, d) || 1n;

      this.n = (n * sign) / divisor;
      this.d = (d * sign) / divisor;
      Object.freeze(this);
    }

    add(other) {
      const o = Fraction.from(other);
      return new Fraction(this.n * o.d + o.n * this.d, this.d * o.d);
    }

    sub(other) {
      const o = Fraction.from(other);
      return new Fraction(this.n * o.d - o.n * this.d, this.d * o.d);
    }

    mul(other) {
      const o = Fraction.from(other);
      return new Fraction(this.n * o.n, this.d * o.d);
    }

    div(other) {
      const o = Fraction.from(other);
      if (o.n === 0n) throw new RangeError('除数不能为 0');
      return new Fraction(this.n * o.d, this.d * o.n);
    }

    neg() {
      return new Fraction(-this.n, this.d);
    }

    inv() {
      if (this.n === 0n) throw new RangeError('0 没有倒数');
      return new Fraction(this.d, this.n);
    }

    abs() {
      return this.n < 0n ? this.neg() : this;
    }

    isZero() {
      return this.n === 0n;
    }

    isOne() {
      return this.n === 1n && this.d === 1n;
    }

    isInteger() {
      return this.d === 1n;
    }

    equals(other) {
      const o = Fraction.from(other);
      return this.n === o.n && this.d === o.d;
    }

    compare(other) {
      const o = Fraction.from(other);
      const diff = this.n * o.d - o.n * this.d;
      if (diff < 0n) return -1;
      if (diff > 0n) return 1;
      return 0;
    }

    toString() {
      return this.d === 1n ? this.n.toString() : `${this.n}/${this.d}`;
    }

    /** 生成行内 LaTeX；负分数写成 -\frac{a}{b}，避免 \frac{-a}{b}。 */
    toLatex() {
      if (this.d === 1n) return this.n.toString();
      const sign = this.n < 0n ? '-' : '';
      const absNumerator = this.n < 0n ? -this.n : this.n;
      return `${sign}\\frac{${absNumerator}}{${this.d}}`;
    }

    /** 仅用于展示或调试，不参与精确计算。 */
    toNumber() {
      return Number(this.n) / Number(this.d);
    }

    static parse(text) {
      if (typeof text !== 'string') throw new TypeError('分数必须是字符串');
      const trimmed = text.trim();
      if (trimmed === '') throw new RangeError('分数不能为空');

      const match = /^([+-]?\d+)(?:\s*\/\s*([+-]?\d+))?$/.exec(trimmed);
      if (!match) throw new RangeError(`无法识别的分数："${text}"`);

      const numerator = BigInt(match[1]);
      const denominator = match[2] === undefined ? 1n : BigInt(match[2]);
      return new Fraction(numerator, denominator);
    }

    static from(value) {
      if (value instanceof Fraction) return value;
      if (typeof value === 'string') return Fraction.parse(value);
      return new Fraction(value);
    }
  }

  Fraction.ZERO = new Fraction(0n);
  Fraction.ONE = new Fraction(1n);

  HA.Fraction = Fraction;
})(window.HA = window.HA || {});
