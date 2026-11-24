/* =========================================================
   parser.js —— 单格输入解析（纯函数，不依赖 DOM）
   浏览器：<script src="core/parser.js"> → window.CellParser
   Node：  const CellParser = require('./core/parser.js')
   ---------------------------------------------------------
   一个格子只放"一个数值表达式"（不能引用其他矩阵/变量）：
     空                        → 0
     123 / -1.5 / 1e-3         普通数字、科学计数法
     1/2                       分数
     10^9 / 10**9 / 2^-3       幂
     sin(30°) / cos(pi/6)      三角函数（默认弧度，° 表示角度）
     sqrt(2) / abs(-3) / ln(e) 常用函数
     (1+2)*3                   四则运算与括号
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CellParser = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  class ParseError extends Error {
    constructor(message, raw, pos) {
      super(message);
      this.name = 'ParseError';
      this.raw = raw;
      this.pos = pos;
    }
  }

  const MAX_LEN = 200;
  const MAX_DEPTH = 32;
  const DEG = Math.PI / 180;

  const CONSTS = { pi: Math.PI, 'π': Math.PI, e: Math.E };

  const FUNCS = {
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    asin: Math.asin,
    acos: Math.acos,
    atan: Math.atan,
    sqrt: (x) => {
      if (x < 0) throw new ParseError('sqrt 的参数不能是负数');
      return Math.sqrt(x);
    },
    abs: Math.abs,
    ln: (x) => {
      if (x <= 0) throw new ParseError('ln 的参数必须大于 0');
      return Math.log(x);
    },
    log: (x) => {
      if (x <= 0) throw new ParseError('log 的参数必须大于 0');
      return Math.log10(x);
    },
    exp: Math.exp
  };

  const FUNC_NAMES = Object.keys(FUNCS).join('、');
  const CONST_NAMES = 'pi、π、e';

  /* ---------------- 解析器 ---------------- */

  function makeParser(src) {
    let i = 0;
    let depth = 0;
    const s = src;

    const fail = (msg) => { throw new ParseError(msg, src, i); };
    const ch = () => s[i];
    const skip = () => { while (i < s.length && /\s/.test(s[i])) i++; };

    function enter() {
      depth++;
      if (depth > MAX_DEPTH) fail('表达式嵌套太深');
    }
    function leave() { depth--; }

    function parseExpr() {
      let v = parseTerm();
      for (;;) {
        skip();
        const c = ch();
        if (c === '+' || c === '-') { i++; const r = parseTerm(); v = c === '+' ? v + r : v - r; }
        else return v;
      }
    }

    function parseTerm() {
      let v = parseUnary();
      for (;;) {
        skip();
        const c = ch();
        if (c === '*') {
          if (s[i + 1] === '*') break; // ** 交给幂运算处理
          i++; v = v * parseUnary();
        } else if (c === '/') {
          i++;
          const r = parseUnary();
          if (r === 0) fail('除数不能为 0');
          v = v / r;
        } else return v;
      }
      return v;
    }

    function parseUnary() {
      skip();
      const c = ch();
      if (c === '+') { i++; return parseUnary(); }
      if (c === '-') { i++; return -parseUnary(); }
      return parsePower();
    }

    function parsePower() {
      const base = parsePostfix();
      skip();
      if (ch() === '^' || (ch() === '*' && s[i + 1] === '*')) {
        i += ch() === '^' ? 1 : 2;
        const exp = parseUnary();          // 右结合，且允许负指数
        const v = Math.pow(base, exp);
        if (!Number.isFinite(v)) fail('幂运算结果超出范围');
        return v;
      }
      return base;
    }

    function parsePostfix() {
      let v = parsePrimary();
      for (;;) {
        skip();
        if (ch() === '°') { i++; v *= DEG; continue; }
        const rest = s.slice(i);
        const m = /^deg\b/i.exec(rest);
        if (m) { i += m[0].length; v *= DEG; continue; }
        return v;
      }
    }

    function parsePrimary() {
      skip();
      const c = ch();
      if (c === undefined) fail('表达式不完整');

      /* 括号 */
      if (c === '(') {
        i++; enter();
        const v = parseExpr();
        skip();
        if (ch() !== ')') fail('缺少右括号');
        i++; leave();
        return v;
      }

      /* 数字 */
      const numMatch = /^(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][-+]?\d+)?/.exec(s.slice(i));
      if (numMatch) {
        i += numMatch[0].length;
        const v = Number(numMatch[0]);
        if (!Number.isFinite(v)) fail('数字超出范围');
        return v;
      }

      /* 标识符：函数或常数 */
      const idMatch = /^[A-Za-zπ]+/.exec(s.slice(i));
      if (idMatch) {
        const name = idMatch[0];
        const lower = name.toLowerCase();
        i += name.length;

        if (Object.prototype.hasOwnProperty.call(FUNCS, lower)) {
          skip();
          if (ch() !== '(') fail(`函数 ${lower} 后面需要括号，例如 ${lower}(30°)`);
          i++; enter();
          const arg = parseExpr();
          skip();
          if (ch() !== ')') fail(`函数 ${lower} 缺少右括号`);
          i++; leave();
          try {
            const v = FUNCS[lower](arg);
            if (!Number.isFinite(v)) fail(`${lower} 的结果超出范围`);
            return v;
          } catch (e) {
            if (e instanceof ParseError) throw e;
            fail(`${lower} 计算失败`);
          }
        }

        if (Object.prototype.hasOwnProperty.call(CONSTS, lower)) return CONSTS[lower];

        fail(`不认识的函数或常数「${name}」（支持：${FUNC_NAMES}；常数：${CONST_NAMES}）`);
      }

      fail(`看不懂「${s.slice(i, i + 12)}」`);
    }

    return { run: () => { const v = parseExpr(); skip(); if (i < s.length) fail(`多余的字符「${s.slice(i)}」`); return v; } };
  }

  /* ---------------- 对外接口 ---------------- */

  function parseCell(raw) {
    const text = String(raw === undefined || raw === null ? '' : raw).trim();
    if (text === '') return 0;
    if (text.length > MAX_LEN) throw new ParseError('单个格子里的内容太长（最多 200 字符）', text);

    let v;
    try {
      v = makeParser(text).run();
    } catch (e) {
      if (e instanceof ParseError) {
        if (e.raw === undefined) e.raw = text;
        throw e;
      }
      throw new ParseError('表达式解析失败', text);
    }

    if (!Number.isFinite(v)) throw new ParseError('计算结果超出数字范围', text);
    // 消除 -0
    return Object.is(v, -0) ? 0 : v;
  }

  /** 批量解析矩阵（二维字符串数组），出错时补上行列信息 */
  function parseMatrix(cells) {
    return cells.map((row, i) => row.map((raw, j) => {
      try {
        return parseCell(raw);
      } catch (e) {
        const err = new ParseError(`第 ${i + 1} 行第 ${j + 1} 列：${e.message}`, raw);
        err.row = i;
        err.col = j;
        throw err;
      }
    }));
  }

  return {
    ParseError,
    parseCell,
    parseMatrix,
    FUNC_NAMES,
    CONST_NAMES,
    FUNC_LIST: Object.keys(FUNCS),
    CONST_LIST: Object.keys(CONSTS)
  };
});
