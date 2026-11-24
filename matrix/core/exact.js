/* =========================================================
   exact.js —— 精确数显示（分数 / 根号），用于二次型规范形
   ---------------------------------------------------------
   formatExact(0.5)        → "1/2"
   formatExact(1.4142135)  → "√2"
   formatExact(0.7071067)  → "√2/2"
   formatExact(1.2247448)  → "√6/2"
   formatComplex({re,im})  → "0 + (√2/2)i"
   找不到漂亮形式时退回小数。
   浏览器：<script src="core/exact.js"> → window.Exact
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Exact = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MAX_DEN = 100000;
  const EPS = 1e-9;

  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b) { const t = a % b; a = b; b = t; }
    return a || 1;
  }

  /**
   * 精确十进制 → 分数（对应工具箱的 BigInt Fraction 思路）
   * 0.1 → {p:1,q:10}，0.25 → {p:1,q:4}，1.5 → {p:3,q:2}
   * 小数位超过 9 位时返回 null，交给连分数兜底。
   */
  function exactDecimal(x) {
    if (!Number.isFinite(x)) return null;
    const text = String(x);
    const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text);
    if (!match) return null;

    const sign = match[1] === '-' ? -1n : 1n;
    const intPart = match[2];
    const fracPart = match[3] || '';
    if (fracPart.length > 9) return null;

    const numerator = BigInt(intPart + fracPart) * sign;
    let denominator = 10n ** BigInt(fracPart.length);

    let a = numerator < 0n ? -numerator : numerator;
    let b = denominator;
    while (b) { const t = a % b; a = b; b = t; }
    const g = a || 1n;

    const p = Number(numerator / g);
    const q = Number(denominator / g);
    if (!Number.isSafeInteger(p) || !Number.isSafeInteger(q)) return null;
    if (q === 0 || q > 100000) return null;
    return { p, q };
  }

  /** 连分数逼近：返回 {p,q} 或 null */
  function rationalize(x, maxDen, tol) {
    if (!Number.isFinite(x)) return null;
    const maxD = maxDen || MAX_DEN;
    const eps = tol || EPS;
    if (Math.abs(x) < 1e-12) return { p: 0, q: 1 };

    /* 精确十进制优先：0.1 就是 1/10，而不是连分数逼近 */
    const exact = exactDecimal(x);
    if (exact) {
      const maxD0 = maxDen || MAX_DEN;
      if (exact.q <= maxD0) return exact;
    }

    const sign = x < 0 ? -1 : 1;
    const v = Math.abs(x);

    if (Math.abs(v - Math.round(v)) < eps) return { p: sign * Math.round(v), q: 1 };

    let h0 = 0, h1 = 1, k0 = 1, k1 = 0;
    let b = v;

    for (let i = 0; i < 40; i++) {
      const a = Math.floor(b);
      const h2 = a * h1 + h0;
      const k2 = a * k1 + k0;
      if (k2 > maxD) break;
      h0 = h1; h1 = h2;
      k0 = k1; k1 = k2;

      if (k1 > 0 && Math.abs(v - h1 / k1) < eps * Math.max(1, v)) {
        const g = gcd(h1, k1);
        return { p: sign * h1 / g, q: k1 / g };
      }

      const frac = b - a;
      if (frac < 1e-15) break;
      b = 1 / frac;
    }
    return null;
  }

  /** v 若形如 s·√k / q 则返回 {sign,s,k,q}，否则 null */
  function sqrtExact(v) {
    if (!Number.isFinite(v) || Math.abs(v) < 1e-12) return null;

    const sign = v < 0 ? -1 : 1;
    const sq = rationalize(v * v, 100000, 1e-7);
    if (!sq || sq.p <= 0) return null;

    let N = sq.p * sq.q;      /* v = √(p/q) = √(pq)/q */
    const q = sq.q;
    let s = 1;

    for (let d = 2; d * d <= N && d <= 200000; d++) {
      while (N % (d * d) === 0) {
        N /= d * d;
        s *= d;
      }
    }
    /* N 现在无平方因子 */
    if (N > 5000 || s > 5000 || q > 5000) return null;

    /* 反算验证，避免把随机小数硬凑成根号 */
    const recon = sign * s * Math.sqrt(N) / q;
    if (Math.abs(recon - v) > 1e-9 * Math.max(1, Math.abs(v))) return null;

    return { sign, s, k: N, q };
  }

  function fmtRat(r) {
    if (r.q === 1) return r.p < 0 ? `−${Math.abs(r.p)}` : String(r.p);
    const sign = r.p < 0 ? '−' : '';
    return `${sign}${Math.abs(r.p)}/${r.q}`;
  }

  function fmtSqrt(sq) {
    let s = sq.s;
    let q = sq.q;

    /* 约分：2√3/12 → √3/6 */
    if (q !== 1) {
      const g = gcd(s, q);
      s /= g;
      q /= g;
    }

    const num = sq.k === 1
      ? String(s)
      : (s === 1 ? `√${sq.k}` : `${s}√${sq.k}`);
    const body = q === 1 ? num : `${num}/${q}`;
    return (sq.sign < 0 ? '−' : '') + body;
  }

  /** 数字 → 精确字符串（分数/根号），不行就返回 null */
  function exactString(v) {
    /* 先只接受分母不大的分数，避免把 √2/2 写成 13860/19601 */
    const r = rationalize(v, 2000, 1e-9);
    if (r) return fmtRat(r);

    const sq = sqrtExact(v);
    if (sq) return fmtSqrt(sq);

    /* 再放宽一次：分母较大但非常接近的分数（如 1/2500） */
    const r2 = rationalize(v, 100000, 1e-12);
    if (r2) return fmtRat(r2);

    return null;
  }

  /** 带兜底：找不到精确形式就按 4 位小数 */
  function formatExact(v) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return String(v);
    if (Object.is(v, -0)) return '0';
    if (Math.abs(v) < 1e-12) return '0';

    const exact = exactString(v);
    if (exact) return exact;

    const rounded = Number(v.toFixed(6));
    return String(rounded);
  }

  /** 复数 {re, im} → 精确字符串 */
  function formatComplex(z) {
    if (typeof z === 'number') return formatExact(z);
    const re = Math.abs(z.re) < 1e-12 ? 0 : z.re;
    const im = Math.abs(z.im) < 1e-12 ? 0 : z.im;

    if (im === 0) return formatExact(re);
    const imText = formatExact(Math.abs(im));
    const sign = im < 0 ? '−' : '+';

    if (re === 0) return `${im < 0 ? '−' : ''}${imText}i`;
    return `${formatExact(re)} ${sign} ${imText}i`;
  }

  return {
    rationalize,
    sqrtExact,
    formatExact,
    formatComplex,
    exactString,
    gcd
  };
});
