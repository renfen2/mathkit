/**
 * 导数工具：小型 AST 解析与符号求导。
 *
 * 只支持题目范围内的表达式：
 * 数字、x、e、pi、+ - * / ^、括号、sin/cos/ln/exp。
 * 不实现通用符号计算，遇到超出范围的函数或幂直接抛出“暂不支持”。
 */
(function (HA) {
  'use strict';

  const Analysis = HA.Analysis = HA.Analysis || {};

  class DerivativeError extends Error {
    constructor(message) {
      super(message);
      this.name = 'DerivativeError';
    }
  }

  const FUNCTIONS = new Set(['sin', 'cos', 'tan', 'ln', 'exp', 'sqrt']);
  const CONSTANTS = Object.freeze({ e: Math.E, pi: Math.PI });

  /* 可调参数：除 x（变量）和 e（自然常数）外的任意单个小写字母。
     解析成 param 节点，求导时视为常数，渲染时保留字母本身。 */
  const RESERVED_SINGLE = new Set(['x', 'e']);
  const MAX_PARAMS = 4;
  const params = { a: 1 };

  function isParamName(name) {
    return typeof name === 'string'
      && name.length === 1
      && /^[a-z\u03B1-\u03C9\u0391-\u03A9]$/.test(name)
      && !RESERVED_SINGLE.has(name);
  }

  function setParam(name, value) {
    if (!isParamName(name)) throw new DerivativeError(`不支持的参数 ${name}。`);
    const number = Number(value);
    if (!Number.isFinite(number)) throw new DerivativeError('参数必须是有限数字。');
    params[name] = number;
  }

  function getParams() { return Object.assign({}, params); }

  /** 扫描 AST，返回用到的参数名（按出现顺序去重） */
  function collectParams(node, found) {
    const list = found || [];
    if (!node || typeof node !== 'object') return list;

    if (node.type === 'param' && !list.includes(node.name)) list.push(node.name);

    collectParams(node.left, list);
    collectParams(node.right, list);
    collectParams(node.child, list);
    collectParams(node.arg, list);
    collectParams(node.base, list);
    collectParams(node.exponent, list);

    return list;
  }

  function num(value) {
    return { type: 'num', value };
  }

  function variable() {
    return { type: 'var' };
  }

  function neg(child) {
    return { type: 'neg', child };
  }

  function binary(type, left, right) {
    return { type, left, right };
  }

  function makePower(base, exponent) {
    return { type: 'pow', base, exponent };
  }

  function fn(name, arg) {
    return { type: 'fn', name, arg };
  }

  function normalizeSource(input) {
    const superscripts = {
      '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
      '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
    };

    const text = String(input == null ? '' : input)
      .replace(/[×·⋅]/g, '*')
      .replace(/÷/g, '/')
      .replace(/[−–]/g, '-')
      .replace(/ˣ/g, '^x')
      .replace(/(\^?)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (match, caret, digits) => {
        const mapped = [...digits].map((digit) => superscripts[digit]).join('');
        return `${caret || '^'}${mapped}`;
      });

    return text.replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/\s+/g, '');
  }

  function tokenize(input) {
    const source = normalizeSource(input);

    if (!source) throw new DerivativeError('请输入函数表达式。');

    const tokens = [];
    let index = 0;

    while (index < source.length) {
      const rest = source.slice(index);

      if (source.startsWith('**', index)) {
        tokens.push({ type: 'op', value: '^' });
        index += 2;
        continue;
      }

      let match = /^(?:\d+(?:\.\d+)?|\.\d+)/.exec(rest);
      if (match) {
        tokens.push({ type: 'number', value: Number(match[0]) });
        index += match[0].length;
        continue;
      }

      match = /^[A-Za-z_\u0370-\u03FF][A-Za-z0-9_\u0370-\u03FF]*/.exec(rest);
      if (match) {
        tokens.push({ type: 'ident', value: match[0] });
        index += match[0].length;
        continue;
      }

      const char = source[index];
      if ('+-*/^()'.includes(char)) {
        tokens.push({ type: 'op', value: char });
        index += 1;
        continue;
      }

      throw new DerivativeError(`暂不支持字符“${char}”。`);
    }

    return tokens;
  }

  function parse(input) {
    const tokens = tokenize(input);
    const usedParams = new Set();
    let position = 0;

    function peek() {
      return tokens[position];
    }

    function expect(value) {
      const token = peek();
      if (!token || token.type !== 'op' || token.value !== value) {
        throw new DerivativeError(`表达式语法错误：缺少“${value}”。`);
      }
      position += 1;
    }

    function parseExpression() {
      let node = parseTerm();

      while (peek() && peek().type === 'op'
        && (peek().value === '+' || peek().value === '-')) {
        const operator = peek().value;
        position += 1;
        const right = parseTerm();
        node = binary(operator === '+' ? 'add' : 'sub', node, right);
      }

      return node;
    }

    function parseTerm() {
      let node = parseUnary();

      while (peek()) {
        const token = peek();

        if (token.type === 'op' && (token.value === '*' || token.value === '/')) {
          position += 1;
          const right = parseUnary();
          node = binary(token.value === '*' ? 'mul' : 'div', node, right);
          continue;
        }

        // 支持 2x、2(x+1)、x sin(x) 这类隐式乘法。
        if (token.type === 'number'
          || token.type === 'ident'
          || (token.type === 'op' && token.value === '(')) {
          const right = parseUnary();
          node = binary('mul', node, right);
          continue;
        }

        break;
      }

      return node;
    }

    function parseUnary() {
      const token = peek();

      if (token && token.type === 'op' && (token.value === '+' || token.value === '-')) {
        position += 1;
        const child = parseUnary();
        return token.value === '-' ? neg(child) : child;
      }

      return parsePower();
    }

    function parsePower() {
      const base = parsePrimary();

      if (peek() && peek().type === 'op' && peek().value === '^') {
        position += 1;
        const exponent = parseUnary();
        return makePower(base, exponent);
      }

      return base;
    }

    function parsePrimary() {
      const token = peek();

      if (!token) {
        throw new DerivativeError('表达式不完整，缺少操作数。');
      }

      if (token.type === 'number') {
        position += 1;
        return num(token.value);
      }

      if (token.type === 'ident') {
        position += 1;
        const name = token.value;

        if (peek() && peek().type === 'op' && peek().value === '(') {
          if (!FUNCTIONS.has(name)) {
            throw new DerivativeError(`暂不支持函数 ${name}。`);
          }
          position += 1;
          const arg = parseExpression();
          expect(')');
          return fn(name, arg);
        }

        if (FUNCTIONS.has(name)) {
          throw new DerivativeError(`函数 ${name} 需要括号，例如 ${name}(x)。`);
        }
        if (name === 'x') return variable();
        if (isParamName(name)) {
          if (!usedParams.has(name)) {
            if (usedParams.size >= MAX_PARAMS) {
              throw new DerivativeError(`最多支持 ${MAX_PARAMS} 个参数，${name} 是第 ${usedParams.size + 1} 个。`);
            }
            usedParams.add(name);
          }
          return { type: 'param', name };
        }
        if (Object.prototype.hasOwnProperty.call(CONSTANTS, name)) {
          return { type: 'const', name, value: CONSTANTS[name] };
        }

        throw new DerivativeError(`暂不支持函数或符号“${name}”。`);
      }

      if (token.type === 'op' && token.value === '(') {
        position += 1;
        const node = parseExpression();
        expect(')');
        return node;
      }

      throw new DerivativeError(`表达式语法错误：意外的“${token.value || token.type}”。`);
    }

    const ast = parseExpression();
    if (position < tokens.length) {
      const token = tokens[position];
      throw new DerivativeError(`表达式语法错误：意外的“${token.value || token.type}”。`);
    }

    return ast;
  }

  function isNumber(node, value) {
    return node && node.type === 'num'
      && (value === undefined || node.value === value);
  }

  function nodesEqual(a, b) {
    if (!a || !b || a.type !== b.type) return false;
    switch (a.type) {
      case 'num': return a.value === b.value;
      case 'const':
      case 'var':
      case 'param': return a.name === b.name;
      case 'neg': return nodesEqual(a.child, b.child);
      case 'fn': return a.name === b.name && nodesEqual(a.arg, b.arg);
      case 'pow': return nodesEqual(a.base, b.base) && nodesEqual(a.exponent, b.exponent);
      default: return nodesEqual(a.left, b.left) && nodesEqual(a.right, b.right);
    }
  }

  function normalizeProduct(nodes) {
    const factors = [];
    let coefficient = 1;

    function push(node) {
      if (!node) return;
      if (node.type === 'mul') { push(node.left); push(node.right); }
      else if (node.type === 'num') { coefficient *= node.value; }
      else { factors.push(node); }
    }
    nodes.forEach(push);

    const groups = new Map();
    factors.forEach(function (factor) {
      const key = render(factor);
      if (!groups.has(key)) groups.set(key, { node: factor, count: 0 });
      groups.get(key).count += 1;
    });

    if (groups.size > 1) {
      return nodes.length === 2 ? binary('mul', nodes[0], nodes[1]) : nodes[0];
    }

    const parts = [];
    groups.forEach(function (item) {
      parts.push(item.count === 1 ? item.node : makePower(item.node, num(item.count)));
    });
    if (!parts.length) return num(coefficient);
    if (coefficient !== 1) parts.unshift(num(coefficient));

    let result = parts[0];
    for (let i = 1; i < parts.length; i += 1) result = binary('mul', result, parts[i]);
    return result;
  }

  function collectTerms(node) {
    const terms = new Map();
    let constant = 0;

    function walk(current, sign) {
      if (!current) return;
      if (current.type === 'add') { walk(current.left, sign); walk(current.right, sign); return; }
      if (current.type === 'sub') { walk(current.left, sign); walk(current.right, -sign); return; }
      if (current.type === 'neg') { walk(current.child, -sign); return; }
      if (current.type === 'num') { constant += sign * current.value; return; }

      let coef = sign;
      let body = current;
      if (current.type === 'mul' && current.left.type === 'num') {
        coef *= current.left.value;
        body = current.right;
      }
      const key = render(body);
      const item = terms.get(key) || { body: body, coef: 0 };
      item.coef += coef;
      terms.set(key, item);
    }

    walk(node, 1);

    const parts = [];
    terms.forEach(function (item) {
      if (!item.coef) return;
      if (item.coef === 1) parts.push(item.body);
      else if (item.coef === -1) parts.push(neg(item.body));
      else parts.push(binary('mul', num(item.coef), item.body));
    });
    if (!parts.length) return num(constant);

    let result = parts[0];
    for (let i = 1; i < parts.length; i += 1) result = binary('add', result, parts[i]);
    if (constant > 0) result = binary('add', result, num(constant));
    else if (constant < 0) result = binary('sub', result, num(-constant));
    return result;
  }

  function simplify(node) {
    switch (node.type) {
      case 'num':
      case 'const':
      case 'var':
      case 'param':
        return node;

      case 'neg': {
        const child = simplify(node.child);
        if (isNumber(child)) return num(-child.value);
        if (child.type === 'neg') return child.child;
        return neg(child);
      }

      case 'add': {
        const left = simplify(node.left);
        const right = simplify(node.right);
        if (isNumber(left) && isNumber(right)) return num(left.value + right.value);
        if (isNumber(left, 0)) return right;
        if (isNumber(right, 0)) return left;
        return collectTerms(binary('add', left, right));
      }

      case 'sub': {
        const left = simplify(node.left);
        const right = simplify(node.right);
        if (isNumber(left) && isNumber(right)) return num(left.value - right.value);
        if (isNumber(right, 0)) return left;
        if (isNumber(left, 0)) return simplify(neg(right));
        return collectTerms(binary('sub', left, right));
      }

      case 'mul': {
        const left = simplify(node.left);
        const right = simplify(node.right);
        if (isNumber(left) && isNumber(right)) return num(left.value * right.value);
        if (isNumber(left, 0) || isNumber(right, 0)) return num(0);
        if (isNumber(left, 1)) return right;
        if (isNumber(right, 1)) return left;
        return normalizeProduct([left, right]);
      }

      case 'div': {
        const left = simplify(node.left);
        const right = simplify(node.right);
        if (isNumber(left) && isNumber(right) && right.value !== 0) {
          return num(left.value / right.value);
        }
        if (isNumber(left, 0)) return num(0);
        if (isNumber(right, 1)) return left;
        if (nodesEqual(left, right)) return num(1);
        if (left.type === 'pow' && right.type === 'pow' && nodesEqual(left.base, right.base)) {
          const exponent = simplify(binary('sub', left.exponent, right.exponent));
          return simplify(binary('pow', left.base, exponent));
        }
        return binary('div', left, right);
      }

      case 'pow': {
        const base = simplify(node.base);
        const exponent = simplify(node.exponent);
        if (isNumber(exponent, 0)) return num(1);
        if (isNumber(exponent, 1)) return base;
        if (isNumber(base, 1)) return num(1);
        if (isNumber(base) && isNumber(exponent)) {
          return num(Math.pow(base.value, exponent.value));
        }
        return makePower(base, exponent);
      }

      case 'fn': {
        const arg = simplify(node.arg);
        if (node.name === 'ln') {
          if (arg.type === 'const' && arg.name === 'e') return num(1);
          if (isNumber(arg, 1)) return num(0);
        }
        if (arg.type === 'num') {
          const v = arg.value;
          if (node.name === 'exp' && v === 0) return num(1);
          if (node.name === 'sin' && v === 0) return num(0);
          if (node.name === 'tan' && v === 0) return num(0);
          if (node.name === 'cos' && v === 0) return num(1);
          if (node.name === 'sqrt' && v === 0) return num(0);
          if (node.name === 'sqrt' && v === 1) return num(1);
        }
        return fn(node.name, arg);
      }

      default:
        throw new DerivativeError('内部错误：未知表达式节点。');
    }
  }

  function deriveRaw(node) {
    switch (node.type) {
      case 'num':
      case 'const':
      case 'param':
        return num(0);

      case 'var':
        return num(1);

      case 'neg':
        return simplify(neg(deriveRaw(node.child)));

      case 'add':
        return simplify(binary('add', deriveRaw(node.left), deriveRaw(node.right)));

      case 'sub':
        return simplify(binary('sub', deriveRaw(node.left), deriveRaw(node.right)));

      case 'mul':
        return simplify(binary(
          'add',
          binary('mul', deriveRaw(node.left), node.right),
          binary('mul', node.left, deriveRaw(node.right)),
        ));

      case 'div':
        return simplify(binary(
          'div',
          binary(
            'sub',
            binary('mul', deriveRaw(node.left), node.right),
            binary('mul', node.left, deriveRaw(node.right)),
          ),
          makePower(node.right, num(2)),
        ));

      case 'pow':
        return derivePower(node);

      case 'fn': {
        const argDerivative = deriveRaw(node.arg);
        switch (node.name) {
          case 'sin':
            return simplify(binary('mul', fn('cos', node.arg), argDerivative));
          case 'cos':
            return simplify(neg(binary('mul', fn('sin', node.arg), argDerivative)));
          case 'ln':
            return simplify(binary('div', argDerivative, node.arg));
          case 'exp':
            return simplify(binary('mul', fn('exp', node.arg), argDerivative));
          case 'tan':
            /* (tan u)' = u' / cos²u */
            return simplify(binary(
              'div',
              argDerivative,
              makePower(fn('cos', node.arg), num(2)),
            ));
          case 'sqrt':
            /* (√u)' = u' / (2√u) */
            return simplify(binary(
              'div',
              argDerivative,
              binary('mul', num(2), fn('sqrt', node.arg)),
            ));
          default:
            throw new DerivativeError(`暂不支持函数 ${node.name}。`);
        }
      }

      default:
        throw new DerivativeError('内部错误：无法求导的表达式节点。');
    }
  }

  function derivePower(node) {
    const exponent = node.exponent;

    if (exponent.type === 'num') {
      const power = exponent.value;
      if (power === 0) return num(0);
      if (power === 1) return deriveRaw(node.base);

      const baseDerivative = deriveRaw(node.base);
      if (isNumber(baseDerivative, 0)) return num(0);

      return simplify(binary(
        'mul',
        binary('mul', num(power), makePower(node.base, num(power - 1))),
        baseDerivative,
      ));
    }

    const exponentDerivative = deriveRaw(exponent);
    const baseDerivative = deriveRaw(node.base);
    const isConstantBase = node.base.type === 'num' || node.base.type === 'const';

    if (isConstantBase) {
      if (isNumber(exponentDerivative, 0)) return num(0);
      return simplify(binary(
        'mul',
        makePower(node.base, exponent),
        binary('mul', fn('ln', node.base), exponentDerivative),
      ));
    }

    /* 一般情形：(a^b)' = a^b · (b'·ln a + b·a'/a)
       指数为常数时 b'=0，公式自动退化为 b·a^(b-1)·a'，无需特判。 */
    return simplify(binary(
      'mul',
      makePower(node.base, exponent),
      binary(
        'add',
        binary('mul', fn('ln', node.base), exponentDerivative),
        binary('div', binary('mul', exponent, baseDerivative), node.base),
      ),
    ));
  }

  function formatNumber(value) {
    if (!Number.isFinite(value)) {
      throw new DerivativeError('数值超出支持范围。');
    }
    const rounded = Number(value.toPrecision(12));
    return String(Object.is(rounded, -0) ? 0 : rounded);
  }

  function evaluate(node, x) {
    if (!Number.isFinite(x)) {
      throw new DerivativeError('切点 x0 必须是有限数字。');
    }

    let value;

    switch (node.type) {
      case 'num':
      case 'const':
        value = node.value;
        break;

      case 'param':
        value = Number.isFinite(params[node.name]) ? params[node.name] : 1;
        break;

      case 'var':
        value = x;
        break;

      case 'neg':
        value = -evaluate(node.child, x);
        break;

      case 'add':
        value = evaluate(node.left, x) + evaluate(node.right, x);
        break;

      case 'sub':
        value = evaluate(node.left, x) - evaluate(node.right, x);
        break;

      case 'mul':
        value = evaluate(node.left, x) * evaluate(node.right, x);
        break;

      case 'div': {
        const denominator = evaluate(node.right, x);
        if (denominator === 0) {
          throw new DerivativeError(`在 x = ${formatNumber(x)} 处除数为 0，函数无定义。`);
        }
        value = evaluate(node.left, x) / denominator;
        break;
      }

      case 'pow':
        value = Math.pow(evaluate(node.base, x), evaluate(node.exponent, x));
        break;

      case 'fn': {
        const arg = evaluate(node.arg, x);
        switch (node.name) {
          case 'sin':
            value = Math.sin(arg);
            break;
          case 'cos':
            value = Math.cos(arg);
            break;
          case 'exp':
            value = Math.exp(arg);
            break;
          case 'ln':
            if (arg <= 0) {
              throw new DerivativeError(`在 x = ${formatNumber(x)} 处 ln 的参数必须大于 0。`);
            }
            value = Math.log(arg);
            break;
          case 'tan':
            if (Math.abs(Math.cos(arg)) < 1e-12) {
              throw new DerivativeError(`在 x = ${formatNumber(x)} 处 tan 无定义。`);
            }
            value = Math.tan(arg);
            break;
          case 'sqrt':
            if (arg < 0) {
              throw new DerivativeError(`在 x = ${formatNumber(x)} 处 sqrt 的参数不能为负数。`);
            }
            value = Math.sqrt(arg);
            break;
          default:
            throw new DerivativeError(`暂不支持函数 ${node.name}。`);
        }
        break;
      }

      default:
        throw new DerivativeError('内部错误：无法求值的表达式节点。');
    }

    if (!Number.isFinite(value)) {
      throw new DerivativeError(`在 x = ${formatNumber(x)} 处函数值无定义。`);
    }

    return value;
  }

  function parsePoint(raw) {
    const text = String(raw == null ? '' : raw)
      .trim()
      .replace(/^x0?\s*=\s*/i, '');

    if (!text) throw new DerivativeError('请输入切点 x0。');

    if (/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(text)) {
      const value = Number(text);
      if (!Number.isFinite(value)) throw new DerivativeError('切点 x0 必须是有限数字。');
      return value;
    }

    const fraction = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*\/\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))$/.exec(text);
    if (fraction) {
      const denominator = Number(fraction[2]);
      if (denominator === 0) throw new DerivativeError('切点 x0 的分母不能为 0。');
      const value = Number(fraction[1]) / denominator;
      if (!Number.isFinite(value)) throw new DerivativeError('切点 x0 必须是有限数字。');
      return value;
    }

    throw new DerivativeError('x0 需要是数字，例如 1、-2、0.5 或 1/2。');
  }

  function trimFixed(value) {
    if (value === 0) return '0';
    return value.toFixed(3).replace(/\.?0+$/, '');
  }

  function formatDisplay(value) {
    if (!Number.isFinite(value)) return '—';
    if (value === 0) return '0';

    const absolute = Math.abs(value);
    if (absolute >= 1e6 || absolute < 0.001) {
      return value.toExponential(3);
    }

    return trimFixed(value);
  }

  function formatTangent(slope, intercept) {
    const zero = (value) => Math.abs(value) < 1e-12;

    if (zero(slope)) return `y = ${formatDisplay(intercept)}`;

    let slopeText;
    if (zero(slope - 1)) slopeText = 'x';
    else if (zero(slope + 1)) slopeText = '-x';
    else slopeText = `${formatDisplay(slope)}x`;

    if (zero(intercept)) return `y = ${slopeText}`;

    const sign = intercept > 0 ? '+' : '-';
    return `y = ${slopeText} ${sign} ${formatDisplay(Math.abs(intercept))}`;
  }

  function tangent(ast, derivative, x0) {
    const y0 = evaluate(ast, x0);
    const slope = evaluate(derivative, x0);
    const intercept = y0 - slope * x0;

    return {
      x0,
      y0,
      slope,
      intercept,
      pointText: `(${formatDisplay(x0)}, ${formatDisplay(y0)})`,
      slopeText: formatDisplay(slope),
      equation: formatTangent(slope, intercept),
    };
  }

  function render(node, parentPrecedence = 0) {
    let text;
    let precedence;

    switch (node.type) {
      case 'num':
        text = formatNumber(node.value);
        precedence = 5;
        break;

      case 'const':
        text = node.name;
        precedence = 5;
        break;

      case 'param':
        text = node.name;
        precedence = 5;
        break;

      case 'var':
        text = 'x';
        precedence = 5;
        break;

      case 'fn':
        text = `${node.name}(${render(node.arg, 0)})`;
        precedence = 5;
        break;

      case 'neg':
        text = `-${render(node.child, 2)}`;
        precedence = 3;
        break;

      case 'add':
        text = `${render(node.left, 1)} + ${render(node.right, 1)}`;
        precedence = 1;
        break;

      case 'sub':
        text = `${render(node.left, 1)} - ${render(node.right, 2)}`;
        precedence = 1;
        break;

      case 'mul':
        text = `${render(node.left, 2)}*${render(node.right, 2)}`;
        precedence = 2;
        break;

      case 'div':
        text = `${render(node.left, 2)}/${render(node.right, 3)}`;
        precedence = 2;
        break;

      case 'pow':
        text = `${render(node.base, 4)}^${render(node.exponent, 4)}`;
        precedence = 4;
        break;

      default:
        throw new DerivativeError('内部错误：无法格式化表达式。');
    }

    return precedence < parentPrecedence ? `(${text})` : text;
  }

  function derive(input) {
    const ast = parse(input);
    const derivative = simplify(deriveRaw(ast));
    return {
      ast,
      derivative,
      inputText: render(ast),
      derivativeText: render(derivative),
    };
  }

  Analysis.Derivative = Object.freeze({
    DerivativeError,
    setParam,
    getParams,
    isParamName,
    collectParams,
    MAX_PARAMS,
    parse,
    differentiate: (ast) => simplify(deriveRaw(ast)),
    format: (ast) => render(ast),
    evaluate,
    parsePoint,
    tangent,
    formatNumber,
    formatDisplay,
    derive,
  });
})(window.HA = window.HA || {});
