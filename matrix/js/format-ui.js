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


  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /** 符号表达式 → HTML：/ 变竖式分数，^ 变右上角上标 */
  function exprHtml(input) {
    const text = String(input == null ? '' : input);
    const esc = escHtml;
    const tokens = [];
    let i = 0;
    while (i < text.length) {
      const ch = text[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (text.startsWith('**', i)) { tokens.push({ t: 'op', v: '^' }); i += 2; continue; }
      if (/[0-9.]/.test(ch)) {
        const m = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(text.slice(i));
        if (!m) return esc(text);
        tokens.push({ t: 'num', v: m[0] });
        i += m[0].length;
        continue;
      }
      if (/[A-Za-z_\u0370-\u03FF]/.test(ch)) {
        const m = /^[A-Za-z_\u0370-\u03FF][A-Za-z0-9_\u0370-\u03FF]*/.exec(text.slice(i));
        if (!m) return esc(text);
        tokens.push({ t: 'id', v: m[0] });
        i += m[0].length;
        continue;
      }
      if ('+-*/^()'.includes(ch)) { tokens.push({ t: 'op', v: ch }); i++; continue; }
      return esc(text);
    }

    let pos = 0;
    const peek = () => tokens[pos];
    const eat = (v) => {
      const t = tokens[pos];
      if (t && t.t === 'op' && t.v === v) { pos++; return true; }
      return false;
    };
    function parseExpr() {
      let node = parseTerm();
      for (;;) {
        const t = peek();
        if (t && t.t === 'op' && (t.v === '+' || t.v === '-')) {
          pos++;
          node = { t: 'bin', op: t.v, l: node, r: parseTerm() };
        } else break;
      }
      return node;
    }
    function parseTerm() {
      let node = parseUnary();
      for (;;) {
        const t = peek();
        if (t && t.t === 'op' && (t.v === '*' || t.v === '/')) {
          pos++;
          node = { t: 'bin', op: t.v, l: node, r: parseUnary() };
        } else break;
      }
      return node;
    }
    function parseUnary() {
      const t = peek();
      if (t && t.t === 'op' && (t.v === '+' || t.v === '-')) {
        pos++;
        return { t: 'un', op: t.v, x: parseUnary() };
      }
      return parsePower();
    }
    function parsePower() {
      const base = parsePrimary();
      const t = peek();
      if (t && t.t === 'op' && t.v === '^') {
        pos++;
        return { t: 'pow', base, exp: parseUnary() };
      }
      return base;
    }
    function parsePrimary() {
      const t = peek();
      if (!t) throw new Error('eof');
      if (t.t === 'num') { pos++; return { t: 'num', v: t.v }; }
      if (t.t === 'id') {
        pos++;
        if (eat('(')) {
          const arg = parseExpr();
          if (!eat(')')) throw new Error('paren');
          return { t: 'call', f: t.v, arg };
        }
        return { t: 'id', v: t.v };
      }
      if (eat('(')) {
        const x = parseExpr();
        if (!eat(')')) throw new Error('paren');
        return x;
      }
      throw new Error('bad');
    }

    let ast;
    try {
      ast = parseExpr();
      if (pos !== tokens.length) throw new Error('extra');
    } catch (e) {
      return esc(text);
    }

    function prec(n) {
      if (n.t === 'bin') return (n.op === '+' || n.op === '-') ? 1 : 2;
      if (n.t === 'un') return 3;
      if (n.t === 'pow') return 4;
      return 5;
    }
    function render(n, minPrec) {
      minPrec = minPrec || 0;
      let html;
      if (n.t === 'num' || n.t === 'id') html = esc(n.v);
      else if (n.t === 'call') html = esc(n.f) + '(' + render(n.arg, 0) + ')';
      else if (n.t === 'un') {
        const inner = render(n.x, 0);
        html = (n.op === '-' ? '−' : '') + (prec(n.x) < 3 ? '(' + inner + ')' : inner);
      } else if (n.t === 'pow') {
        html = render(n.base, 4) + '<sup>' + render(n.exp, 0) + '</sup>';
      } else if (n.t === 'bin') {
        if (n.op === '+') html = render(n.l, 1) + ' + ' + render(n.r, 1);
        else if (n.op === '-') html = render(n.l, 1) + ' − ' + render(n.r, 2);
        else if (n.op === '*') html = render(n.l, 2) + '·' + render(n.r, 2);
        else if (n.op === '/') html = fracHtml(render(n.l, 0), render(n.r, 0));
      }
      return prec(n) < minPrec ? '(' + html + ')' : html;
    }
    return render(ast, 0);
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
    exprHtml,
    polyHtml
  };
});
