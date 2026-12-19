/* =========================================================
   math-input.js —— 轻量结构化数学输入框
   ---------------------------------------------------------
   支持：
   - 输入 / 自动生成竖式分数，光标进入分母
   - 输入 ^ 或 ** 自动生成上标，光标进入指数
   - 点击分子、分母、指数可直接定位光标
   - 桌面端右键从分数/指数内部跳出到后面
   - value 属性仍返回普通数学文本，兼容现有解析器
   ========================================================= */
(function (root) {
  'use strict';

  const ZWSP = '\u200b';
  const OPERAND_RE = /(?:[A-Za-z]+\s*\([^()]*\)|[A-Za-z0-9_.]+|\([^()]*\))$/;

  function isMathNode(node) {
    return node && node.nodeType === Node.ELEMENT_NODE &&
      (node.classList.contains('mi-frac') || node.classList.contains('mi-sup'));
  }

  function directChild(node, className) {
    if (!node || !node.children) return null;
    return Array.from(node.children).find((child) => child.classList.contains(className)) || null;
  }

  function serializeChildren(node) {
    if (!node) return '';
    let out = '';
    node.childNodes.forEach((child) => { out += serializeNode(child); });
    return out;
  }

  function isFullyParenthesized(text) {
    if (!text || text[0] !== '(' || text[text.length - 1] !== ')') return false;
    let depth = 0;
    for (let i = 0; i < text.length; i += 1) {
      if (text[i] === '(') depth += 1;
      else if (text[i] === ')') {
        depth -= 1;
        if (depth < 0) return false;
        if (depth === 0 && i < text.length - 1) return false;
      }
    }
    return depth === 0;
  }

  function wrapOperand(text) {
    if (!text) return '';
    if (isFullyParenthesized(text)) return text;
    if (/^[A-Za-z0-9_.\u0370-\u03FF]+$/.test(text)) return text;
    if (/^[A-Za-z_][A-Za-z0-9_]*\s*\([^()]*\)$/.test(text)) return text;
    return '(' + text + ')';
  }

  function serializeNode(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.data.replace(/[\u200b\ufeff]/g, '');
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    if (node.classList.contains('mi-frac')) {
      const num = serializeChildren(directChild(node, 'mi-num'));
      const den = serializeChildren(directChild(node, 'mi-den'));
      return wrapOperand(num) + '/' + wrapOperand(den);
    }
    if (node.classList.contains('mi-sup')) {
      const base = serializeChildren(directChild(node, 'mi-base'));
      const exp = serializeChildren(directChild(node, 'mi-exp'));
      return wrapOperand(base) + '^' + wrapOperand(exp);
    }
    return serializeChildren(node);
  }

  /* ---------------------------------------------------------
     把普通表达式文本解析成显示结构
     只用于载入/回填，输入时仍由光标直接编辑结构
     --------------------------------------------------------- */
  function tokenizeMath(text) {
    const tokens = [];
    let i = 0;
    while (i < text.length) {
      const ch = text[i];
      if (/\s/.test(ch)) { i += 1; continue; }
      if (ch === '*' && text[i + 1] === '*') {
        tokens.push({ type: 'op', value: '^' });
        i += 2;
        continue;
      }
      if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(text[i + 1] || ''))) {
        let j = i;
        while (j < text.length && /[0-9.]/.test(text[j])) j += 1;
        const value = text.slice(i, j);
        if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return null;
        tokens.push({ type: 'number', value });
        i = j;
        continue;
      }
      if (/[A-Za-z\u0370-\u03FF_]/.test(ch)) {
        let j = i;
        while (j < text.length && /[A-Za-z0-9\u0370-\u03FF_]/.test(text[j])) j += 1;
        tokens.push({ type: 'id', value: text.slice(i, j) });
        i = j;
        continue;
      }
      if ('+-*/^()'.includes(ch)) {
        tokens.push({ type: ch === '(' || ch === ')' ? 'paren' : 'op', value: ch });
        i += 1;
        continue;
      }
      return null;
    }
    return tokens;
  }

  function parseMathExpression(text) {
    const tokens = tokenizeMath(text);
    if (!tokens || !tokens.length) return null;
    let pos = 0;
    const peek = () => tokens[pos];
    const take = () => tokens[pos++];

    function parsePrimary() {
      const token = peek();
      if (!token) return null;
      if (token.type === 'number') {
        take();
        return { type: 'number', value: token.value, precedence: 5 };
      }
      if (token.type === 'id') {
        take();
        if (peek() && peek().type === 'paren' && peek().value === '(') {
          take();
          const arg = parseAdditive();
          if (!arg || !peek() || peek().value !== ')') return null;
          take();
          return { type: 'call', name: token.value, arg, precedence: 5 };
        }
        return { type: 'id', value: token.value, precedence: 5 };
      }
      if (token.type === 'paren' && token.value === '(') {
        take();
        const inner = parseAdditive();
        if (!inner || !peek() || peek().value !== ')') return null;
        take();
        return inner;
      }
      return null;
    }

    function parsePower() {
      const base = parsePrimary();
      if (!base) return null;
      if (peek() && peek().type === 'op' && peek().value === '^') {
        take();
        const exp = parseUnary();
        if (!exp) return null;
        return { type: 'power', base, exp, precedence: 4 };
      }
      return base;
    }

    function parseUnary() {
      if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = take().value;
        const child = parseUnary();
        if (!child) return null;
        return op === '-' ? { type: 'unary', op: '-', child, precedence: 3 } : child;
      }
      return parsePower();
    }

    function parseMultiplicative() {
      let left = parseUnary();
      if (!left) return null;
      while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
        const op = take().value;
        const right = parseUnary();
        if (!right) return null;
        left = { type: 'binary', op, left, right, precedence: 2 };
      }
      return left;
    }

    function parseAdditive() {
      let left = parseMultiplicative();
      if (!left) return null;
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = take().value;
        const right = parseMultiplicative();
        if (!right) return null;
        left = { type: 'binary', op, left, right, precedence: 1 };
      }
      return left;
    }

    const ast = parseAdditive();
    if (!ast || pos !== tokens.length) return null;
    return ast;
  }

  function renderMathExpression(ast) {
    function fragmentFor(node, parentPrecedence) {
      const fragment = document.createDocumentFragment();
      const wrap = node.precedence < parentPrecedence;
      if (wrap) fragment.appendChild(document.createTextNode('('));
      fragment.appendChild(renderNode(node));
      if (wrap) fragment.appendChild(document.createTextNode(')'));
      return fragment;
    }

    function renderBinary(node) {
      const fragment = document.createDocumentFragment();
      if (node.op === '/') {
        const frac = document.createElement('span');
        frac.className = 'mi-frac';
        const num = document.createElement('span');
        num.className = 'mi-num';
        const den = document.createElement('span');
        den.className = 'mi-den';
        num.appendChild(fragmentFor(node.left, 0));
        den.appendChild(fragmentFor(node.right, 0));
        frac.appendChild(num);
        frac.appendChild(den);
        return frac;
      }
      if (node.op === '+') {
        fragment.appendChild(fragmentFor(node.left, 1));
        fragment.appendChild(document.createTextNode('+'));
        fragment.appendChild(fragmentFor(node.right, 1));
        return fragment;
      }
      if (node.op === '-') {
        fragment.appendChild(fragmentFor(node.left, 1));
        fragment.appendChild(document.createTextNode('-'));
        fragment.appendChild(fragmentFor(node.right, 2));
        return fragment;
      }
      fragment.appendChild(fragmentFor(node.left, 2));
      fragment.appendChild(document.createTextNode(node.op));
      fragment.appendChild(fragmentFor(node.right, 2));
      return fragment;
    }

    function renderNode(node) {
      if (node.type === 'number' || node.type === 'id') {
        return document.createTextNode(node.value);
      }
      if (node.type === 'call') {
        const fragment = document.createDocumentFragment();
        fragment.appendChild(document.createTextNode(node.name + '('));
        fragment.appendChild(fragmentFor(node.arg, 0));
        fragment.appendChild(document.createTextNode(')'));
        return fragment;
      }
      if (node.type === 'unary') {
        const fragment = document.createDocumentFragment();
        fragment.appendChild(document.createTextNode('-'));
        fragment.appendChild(fragmentFor(node.child, 3));
        return fragment;
      }
      if (node.type === 'power') {
        const sup = document.createElement('span');
        sup.className = 'mi-sup';
        const base = document.createElement('span');
        base.className = 'mi-base';
        const exp = document.createElement('span');
        exp.className = 'mi-exp';
        if (node.base.type === 'power') {
          base.appendChild(document.createTextNode('('));
          base.appendChild(fragmentFor(node.base, 0));
          base.appendChild(document.createTextNode(')'));
        } else {
          base.appendChild(fragmentFor(node.base, 4));
        }
        exp.appendChild(fragmentFor(node.exp, 4));
        sup.appendChild(base);
        sup.appendChild(exp);
        return sup;
      }
      if (node.type === 'binary') return renderBinary(node);
      return document.createTextNode('');
    }

    return fragmentFor(ast, 0);
  }

  class MathInput extends HTMLElement {
    constructor() {
      super();
      this._ready = false;
      this._pendingValue = '';
      this._hasPendingValue = false;
      this._lastRange = null;
      this._onBeforeInput = this._onBeforeInput.bind(this);
      this._onPaste = this._onPaste.bind(this);
      this._onCopy = this._onCopy.bind(this);
      this._onCut = this._onCut.bind(this);
      this._onContextMenu = this._onContextMenu.bind(this);
      this._onBlur = this._onBlur.bind(this);
    }

    connectedCallback() {
      if (this._ready) return;
      this._ready = true;
      this.setAttribute('contenteditable', 'true');
      this.setAttribute('role', 'textbox');
      this.setAttribute('aria-multiline', 'false');
      this.setAttribute('spellcheck', 'false');
      if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
      this.addEventListener('beforeinput', this._onBeforeInput);
      this.addEventListener('paste', this._onPaste);
      this.addEventListener('copy', this._onCopy);
      this.addEventListener('cut', this._onCut);
      this.addEventListener('contextmenu', this._onContextMenu);
      this.addEventListener('blur', this._onBlur);

      if (this._hasPendingValue) {
        this._setPlain(this._pendingValue);
      } else if (this.hasAttribute('data-initial-value')) {
        this._setPlain(this.getAttribute('data-initial-value'));
      } else if (!this.hasChildNodes()) {
        this.textContent = '';
      }
    }

    get value() {
      return serializeNode(this).replace(/[\u200b\ufeff]/g, '');
    }

    set value(value) {
      const text = String(value == null ? '' : value);
      this._pendingValue = text;
      this._hasPendingValue = true;
      if (this.isConnected && this._ready) this._setPlain(text);
    }

    focus(options) {
      super.focus(options);
    }

    _setPlain(text) {
      const value = String(text == null ? '' : text);
      this.textContent = '';
      if (value.includes('/') || value.includes('^') || value.includes('**')) {
        const ast = parseMathExpression(value);
        if (ast) {
          this.appendChild(renderMathExpression(ast));
          this.appendChild(document.createTextNode(ZWSP));
          this._lastRange = null;
          this._pendingValue = '';
          this._hasPendingValue = false;
          return;
        }
      }
      this.textContent = value;
      this._lastRange = null;
      this._pendingValue = '';
      this._hasPendingValue = false;
    }

    _currentRange() {
      const selection = root.getSelection && root.getSelection();
      if (!selection || selection.rangeCount === 0) return null;
      const range = selection.getRangeAt(0);
      if (!this.contains(range.commonAncestorContainer)) return null;
      return range;
    }

    _setSelectionRange(range) {
      const selection = root.getSelection && root.getSelection();
      if (!selection) return;
      selection.removeAllRanges();
      selection.addRange(range);
    }

    _caretRange() {
      let range = this._currentRange();
      if (!range) {
        if (this._lastRange && this.contains(this._lastRange.commonAncestorContainer)) {
          range = this._lastRange.cloneRange();
        } else {
          range = document.createRange();
          range.selectNodeContents(this);
          range.collapse(false);
        }
        this._setSelectionRange(range);
      }
      return range;
    }

    saveSelection() {
      const range = this._currentRange();
      if (range) this._lastRange = range.cloneRange();
    }

    _placeCaret(element, atEnd) {
      const range = document.createRange();
      range.selectNodeContents(element);
      range.collapse(!atEnd);
      this._setSelectionRange(range);
      this.focus();
    }

    _placeCaretAfter(node) {
      const range = document.createRange();
      range.setStartAfter(node);
      range.collapse(true);
      this._setSelectionRange(range);
      this.focus();
    }

    _appendZeroWidth(node) {
      const after = document.createTextNode(ZWSP);
      node.parentNode.insertBefore(after, node.nextSibling);
      return after;
    }

    _notifyInput() {
      this.dispatchEvent(new Event('input', { bubbles: true }));
    }

    _takeOperand(range) {
      if (!range.collapsed) {
        const fragment = range.extractContents();
        return { fragment, range };
      }

      const node = range.startContainer;
      const offset = range.startOffset;

      if (node.nodeType === Node.TEXT_NODE) {
        const before = node.data.slice(0, offset);
        const match = before.match(OPERAND_RE);
        if (match) {
          const start = offset - match[0].length;
          const tokenRange = document.createRange();
          tokenRange.setStart(node, start);
          tokenRange.setEnd(node, offset);
          const fragment = tokenRange.extractContents();
          return { fragment, range: tokenRange };
        }

        if (before.replace(/[\u200b\s]/g, '') === '') {
          let previous = node.previousSibling;
          while (previous) {
            if (previous.nodeType === Node.TEXT_NODE) {
              const previousText = previous.data;
              const previousMatch = previousText.match(OPERAND_RE);
              if (previousMatch) {
                const start = previousText.length - previousMatch[0].length;
                const previousRange = document.createRange();
                previousRange.setStart(previous, start);
                previousRange.setEnd(previous, previousText.length);
                const fragment = previousRange.extractContents();
                return { fragment, range: previousRange };
              }
              if (previousText.replace(/[\u200b\s]/g, '') !== '') break;
            } else if (isMathNode(previous)) {
              const previousRange = document.createRange();
              previousRange.selectNode(previous);
              const fragment = previousRange.extractContents();
              return { fragment, range: previousRange };
            } else {
              break;
            }
            previous = previous.previousSibling;
          }
        }
        return { fragment: document.createDocumentFragment(), range };
      }

      if (node.nodeType === Node.ELEMENT_NODE) {
        const previous = node.childNodes[offset - 1];
        if (isMathNode(previous)) {
          const previousRange = document.createRange();
          previousRange.selectNode(previous);
          const fragment = previousRange.extractContents();
          return { fragment, range: previousRange };
        }
      }

      return { fragment: document.createDocumentFragment(), range };
    }

    _buildFraction(fragment) {
      const frac = document.createElement('span');
      frac.className = 'mi-frac';
      const num = document.createElement('span');
      num.className = 'mi-num';
      const den = document.createElement('span');
      den.className = 'mi-den';
      if (fragment) num.appendChild(fragment);
      if (!num.childNodes.length) num.appendChild(document.createTextNode(ZWSP));
      den.appendChild(document.createTextNode(ZWSP));
      frac.appendChild(num);
      frac.appendChild(den);
      return { frac, num, den };
    }

    _buildSuperscript(fragment) {
      const sup = document.createElement('span');
      sup.className = 'mi-sup';
      const base = document.createElement('span');
      base.className = 'mi-base';
      const exp = document.createElement('span');
      exp.className = 'mi-exp';
      if (fragment) base.appendChild(fragment);
      if (!base.childNodes.length) base.appendChild(document.createTextNode(ZWSP));
      exp.appendChild(document.createTextNode(ZWSP));
      sup.appendChild(base);
      sup.appendChild(exp);
      return { sup, base, exp };
    }

    _makeFraction() {
      const range = this._caretRange();
      const taken = this._takeOperand(range);
      const parts = this._buildFraction(taken.fragment);
      taken.range.insertNode(parts.frac);
      this._appendZeroWidth(parts.frac);
      this._placeCaret(parts.den, true);
      this._notifyInput();
    }

    _makeSuperscript() {
      const range = this._caretRange();
      const taken = this._takeOperand(range);
      const parts = this._buildSuperscript(taken.fragment);
      taken.range.insertNode(parts.sup);
      this._appendZeroWidth(parts.sup);
      this._placeCaret(parts.exp, true);
      this._notifyInput();
    }

    _tryDoubleStar() {
      const range = this._caretRange();
      if (!range.collapsed) return false;
      const node = range.startContainer;
      const offset = range.startOffset;
      if (node.nodeType !== Node.TEXT_NODE || offset < 1 || node.data.charAt(offset - 1) !== '*') return false;

      node.data = node.data.slice(0, offset - 1) + node.data.slice(offset);
      const nextRange = document.createRange();
      nextRange.setStart(node, offset - 1);
      nextRange.collapse(true);
      this._setSelectionRange(nextRange);
      const taken = this._takeOperand(nextRange);
      const parts = this._buildSuperscript(taken.fragment);
      taken.range.insertNode(parts.sup);
      this._appendZeroWidth(parts.sup);
      this._placeCaret(parts.exp, true);
      return true;
    }

    _replaceSelectionWithText(text, caretOffset) {
      const range = this._caretRange();
      range.deleteContents();
      const node = document.createTextNode(text);
      range.insertNode(node);
      const caret = document.createRange();
      caret.setStart(node, Math.max(0, Math.min(String(text).length, caretOffset)));
      caret.collapse(true);
      this._setSelectionRange(caret);
      this.focus();
    }

    _wrapSelection(prefix, suffix, caretInside) {
      const range = this._caretRange();
      if (range.collapsed) {
        this._replaceSelectionWithText(prefix + suffix, prefix.length);
        return;
      }
      const fragment = range.extractContents();
      const prefixNode = document.createTextNode(prefix);
      const suffixNode = document.createTextNode(suffix);
      range.insertNode(prefixNode);
      prefixNode.parentNode.insertBefore(fragment, prefixNode.nextSibling);
      prefixNode.parentNode.insertBefore(suffixNode, prefixNode.nextSibling.nextSibling);
      const caret = document.createRange();
      caret.setStart(suffixNode, suffixNode.data.length);
      caret.collapse(true);
      this._setSelectionRange(caret);
      this.focus();
    }

    insertKeyButton(button) {
      const range = this._caretRange();
      const selected = !range.collapsed;

      if (button.dataset.exponent !== undefined) {
        const exponent = button.dataset.exponent;
        let fragment;
        let insertRange = range;
        if (selected) {
          fragment = range.extractContents();
          insertRange = range;
        } else if (this.value.trim() === '') {
          fragment = document.createDocumentFragment();
          fragment.appendChild(document.createTextNode('x'));
        } else {
          const taken = this._takeOperand(range);
          fragment = taken.fragment;
          insertRange = taken.range;
        }
        const parts = this._buildSuperscript(fragment);
        const exp = document.createTextNode(exponent);
        parts.exp.textContent = '';
        parts.exp.appendChild(exp);
        insertRange.insertNode(parts.sup);
        this._appendZeroWidth(parts.sup);
        this._placeCaretAfter(parts.sup);
        this._notifyInput();
        return;
      }

      if (button.dataset.base !== undefined) {
        const parts = this._buildSuperscript(document.createDocumentFragment());
        parts.base.textContent = '';
        parts.base.appendChild(document.createTextNode(button.dataset.base));
        range.insertNode(parts.sup);
        this._appendZeroWidth(parts.sup);
        this._placeCaret(parts.exp, true);
        this._notifyInput();
        return;
      }

      if (button.dataset.fn !== undefined) {
        this._wrapSelection(button.dataset.fn + '(', ')', true);
        this._notifyInput();
        return;
      }

      if (button.hasAttribute('data-parens')) {
        this._wrapSelection('(', ')', true);
        this._notifyInput();
      }
    }

    _onBeforeInput(event) {
      if (event.isComposing) return;
      if (event.inputType !== 'insertText' || typeof event.data !== 'string' || !event.data) return;

      if (event.data === '/') {
        event.preventDefault();
        this._makeFraction();
        return;
      }
      if (event.data === '^') {
        event.preventDefault();
        this._makeSuperscript();
        return;
      }
      if (event.data === '*' && this._tryDoubleStar()) {
        event.preventDefault();
        this._notifyInput();
      }
    }

    _onPaste(event) {
      event.preventDefault();
      const clipboard = event.clipboardData || root.clipboardData;
      const text = clipboard ? clipboard.getData('text/plain') : '';
      if (!text) return;
      const range = this._caretRange();
      range.deleteContents();
      const fragment = document.createDocumentFragment();
      let structured = false;
      if (text.includes('/') || text.includes('^') || text.includes('**')) {
        const ast = parseMathExpression(text);
        if (ast) {
          fragment.appendChild(renderMathExpression(ast));
          structured = true;
        }
      }
      if (!structured) fragment.appendChild(document.createTextNode(text));
      const marker = document.createTextNode(ZWSP);
      fragment.appendChild(marker);
      range.insertNode(fragment);
      const caret = document.createRange();
      caret.setStart(marker, 1);
      caret.collapse(true);
      this._setSelectionRange(caret);
      this.focus();
      this._notifyInput();
    }

    _onCopy(event) {
      const range = this._currentRange();
      if (!range || range.collapsed) return;
      const text = serializeChildren(range.cloneContents());
      if (!text) return;
      event.preventDefault();
      if (event.clipboardData) event.clipboardData.setData('text/plain', text);
    }

    _onCut(event) {
      const range = this._currentRange();
      if (!range || range.collapsed) return;
      const text = serializeChildren(range.cloneContents());
      if (!text) return;
      event.preventDefault();
      if (event.clipboardData) event.clipboardData.setData('text/plain', text);
      range.deleteContents();
      this._setSelectionRange(range);
      this.focus();
      this._notifyInput();
    }

    _onContextMenu(event) {
      const target = event.target;
      const mathNode = target && target.closest ? target.closest('.mi-frac, .mi-sup') : null;
      if (!mathNode || !this.contains(mathNode)) return;
      event.preventDefault();
      const range = document.createRange();
      range.setStartAfter(mathNode);
      range.collapse(true);
      this._setSelectionRange(range);
      this.focus();
    }

    _onBlur() {
      this.saveSelection();
    }
  }

  if (!customElements.get('math-input')) customElements.define('math-input', MathInput);
  root.MathInput = MathInput;
})(window);
