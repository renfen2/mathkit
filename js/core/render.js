/**
 * Render：把 Fraction / Matrix / Vector 转成可读的 HTML 或 LaTeX 字符串。
 *
 * 不依赖外部公式库：分数用上下结构 + CSS 横线，矩阵用方括号包裹表格。
 * 这样双击页面文件也能正常显示，离线可用。
 *
 * 注意：矩阵 HTML 里含 <table>，浏览器不允许它出现在 <p> 内。
 * 调用方必须把 matrixHtml 放进 <div>、<td> 等允许表格的容器中。
 */
(function (HA) {
  'use strict';

  const { Fraction, Matrix, Vector } = HA;

  const HTML_ESCAPES = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
  }

  function fractionHtml(value) {
    const fraction = Fraction.from(value);

    if (fraction.d === 1n) {
      const text = fraction.n < 0n ? `−${-fraction.n}` : fraction.n.toString();
      return `<span class="frac-integer">${text}</span>`;
    }

    const negative = fraction.n < 0n;
    const numerator = negative ? -fraction.n : fraction.n;
    const sign = negative ? '<span class="frac-sign">−</span>' : '';

    return `${sign}<span class="frac">`
      + `<span class="frac-num">${numerator}</span>`
      + `<span class="frac-den">${fraction.d}</span>`
      + '</span>';
  }

  function matrixHtml(matrix, options = {}) {
    if (!(matrix instanceof Matrix)) throw new TypeError('matrixHtml 需要 Matrix');

    const { augmentedAt = null } = options;
    if (augmentedAt !== null
      && (!Number.isInteger(augmentedAt) || augmentedAt <= 0 || augmentedAt >= matrix.cols)) {
      throw new RangeError('augmentedAt 必须是 1 到 cols-1 之间的列下标');
    }

    const body = [];
    for (let row = 0; row < matrix.rows; row += 1) {
      const cells = [];
      for (let col = 0; col < matrix.cols; col += 1) {
        const className = col === augmentedAt ? ' class="augmented-cell"' : '';
        cells.push(`<td${className}>${fractionHtml(matrix.get(row, col))}</td>`);
      }
      body.push(`<tr>${cells.join('')}</tr>`);
    }

    return '<span class="matrix-wrap">'
      + '<span class="matrix-bracket left"></span>'
      + `<table class="matrix-table"><tbody>${body.join('')}</tbody></table>`
      + '<span class="matrix-bracket right"></span>'
      + '</span>';
  }

  function vectorHtml(vector) {
    if (!(vector instanceof Vector)) throw new TypeError('vectorHtml 需要 Vector');
    const cells = vector.toArray()
      .map((value) => `<tr><td>${fractionHtml(value)}</td></tr>`)
      .join('');

    return '<span class="matrix-wrap">'
      + '<span class="matrix-bracket left"></span>'
      + `<table class="matrix-table vector-table"><tbody>${cells}</tbody></table>`
      + '<span class="matrix-bracket right"></span>'
      + '</span>';
  }

  function latexFraction(value) {
    return Fraction.from(value).toLatex();
  }

  function latexMatrix(matrix) {
    if (!(matrix instanceof Matrix)) throw new TypeError('latexMatrix 需要 Matrix');

    const lines = [];
    for (let row = 0; row < matrix.rows; row += 1) {
      const cells = [];
      for (let col = 0; col < matrix.cols; col += 1) {
        cells.push(matrix.get(row, col).toLatex());
      }
      lines.push(cells.join(' & '));
    }

    return '\\begin{bmatrix}\n' + lines.join(' \\\\\n') + '\n\\end{bmatrix}';
  }

  function latexVector(vector) {
    if (!(vector instanceof Vector)) throw new TypeError('latexVector 需要 Vector');
    const lines = vector.toArray().map((value) => value.toLatex());
    return '\\begin{bmatrix}\n' + lines.join(' \\\\\n') + '\n\\end{bmatrix}';
  }

  HA.Render = Object.freeze({
    escapeHtml,
    fractionHtml,
    matrixHtml,
    vectorHtml,
    latexFraction,
    latexMatrix,
    latexVector,
  });
})(window.HA = window.HA || {});
