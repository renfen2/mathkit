/* =========================================================
   format-ui.js —— 界面层：把数值变成网页上显示的 HTML
   （竖直分数、根号、小下标、二次型多项式）
   ---------------------------------------------------------
   这一层只负责“长什么样”，计算都在 core/exact.js。
   以后要换排版（比如纯文本 / 图片 / PDF），只改这里。
   ========================================================= */
(function (root, factory) {
  root.Format = factory(root.Exact);
})(typeof self !== 'undefined' ? self : this, function (Exact) {
  'use strict';

  const E = Exact || {};

  function fracHtml(top, bottom) {
    return `<span class="frac"><span class="frac-top">${top}</span><span class="frac-bottom">${bottom}</span></span>`;
  }

  function gcdNum(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { const t = a % b; a = b; b = t; }
    return a || 1;
  }

  /** 数字 → HTML：整数 / 竖直分数 / 根号分数 */
  function htmlNumber(v) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return String(v);
    if (Object.is(v, -0)) return '0';
    if (Math.abs(v) < 1e-12) return '0';

    const sign = v < 0 ? '−' : '';
    const a = Math.abs(v);

    const r = E.rationalize ? E.rationalize(a, 2000, 1e-9) : null;
    if (r) return r.q === 1 ? sign + String(r.p) : sign + fracHtml(String(r.p), String(r.q));

    const sq = E.sqrtExact ? E.sqrtExact(a) : null;
    if (sq) {
      let s = sq.s;
      let q = sq.q;
      if (q !== 1 && s !== 1) {
        const g = gcdNum(s, q);
        s /= g;
        q /= g;
      }
      const num = sq.k === 1 ? String(s) : (s === 1 ? `√${sq.k}` : `${s}√${sq.k}`);
      return q === 1 ? sign + num : sign + fracHtml(num, String(q));
    }

    const r2 = E.rationalize ? E.rationalize(a, 100000, 1e-12) : null;
    if (r2) return r2.q === 1 ? sign + String(r2.p) : sign + fracHtml(String(r2.p), String(r2.q));

    return sign + String(Math.round(a * 1e4) / 1e4);
  }

  function plainNumber(v) {
    if (typeof v !== 'number') return String(v);
    if (!Number.isFinite(v)) return String(v);
    if (Math.abs(v) < 1e-12) return '0';
    const sign = v < 0 ? '-' : '';
    const a = Math.abs(v);
    const r = E.rationalize ? E.rationalize(a, 10000, 1e-9) : null;
    if (r) return sign + (r.q === 1 ? String(r.p) : r.p + '/' + r.q);
    return sign + String(Math.round(a * 1e4) / 1e4);
  }

  function varHtml(name) {
    const m = /^([a-z])(\d+)$/.exec(String(name));
    return m ? `${m[1]}<sub>${m[2]}</sub>` : String(name);
  }

  /** 复数 → HTML（虚部 i 放在分数外面） */
  function complexHtml(z) {
    if (typeof z === 'number') return htmlNumber(z);

    const re = Math.abs(z.re) < 1e-12 ? 0 : z.re;
    const im = Math.abs(z.im) < 1e-12 ? 0 : z.im;

    if (im === 0) return htmlNumber(re);
    const imPart = htmlNumber(im);
    if (re === 0) return `${imPart}i`;
    return `${htmlNumber(re)} ${im > 0 ? '+' : '−'} ${htmlNumber(Math.abs(im))}i`;
  }

  /** 文本里的 x1、y2 变成小下标，a/b 变成竖直分数 */
  function mathText(text) {
    return String(text || '')
      .replace(/\b([xyzw])(\d+)\b/g, '$1<sub>$2</sub>')
      .replace(/(^|[^0-9/])(\d+)\/(\d+)(?![0-9/])/g, (m, pre, a, b) => `${pre}${fracHtml(a, b)}`);
  }

  /** 对称矩阵 → 二次型多项式 HTML */
  function polyHtml(A, vars) {
    const n = A.length;
    const terms = [];
    for (let i = 0; i < n; i++) {
      const a = A[i][i];
      if (Math.abs(a) > 1e-9) terms.push({ c: a, body: `${varHtml(vars[i])}²` });
    }
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const c = 2 * A[i][j];
        if (Math.abs(c) > 1e-9) terms.push({ c, body: `${varHtml(vars[i])}·${varHtml(vars[j])}` });
      }
    }
    if (!terms.length) return '0';

    let out = '';
    terms.forEach((t, idx) => {
      const abs = Math.abs(t.c);
      const coef = Math.abs(abs - 1) < 1e-9 ? '' : htmlNumber(abs);
      const sign = t.c < 0 ? '−' : '+';
      if (idx === 0) out += (t.c < 0 ? '−' : '') + coef + t.body;
      else out += ` ${sign} ${coef}${t.body}`;
    });
    return out;
  }

  return {
    fracHtml,
    htmlNumber,
    plainNumber,
    varHtml,
    complexHtml,
    mathText,
    polyHtml
  };
});
