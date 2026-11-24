/**
 * 求解结果视图：分类、统计、解、RREF 与代回验证。
 * 不处理动画、步骤列表或页面状态。
 */
(function (HA) {
  'use strict';

  const UI = HA.UI = HA.UI || {};
  const { byId } = UI.dom;
  const { matrixHtml, vectorHtml, fractionHtml, escapeHtml } = HA.Render;

  const STATUS_META = Object.freeze({
    unique: {
      label: '唯一解',
      badgeClass: 'success',
      summary: (result) => `系数矩阵与增广矩阵的秩都为 ${result.rank}，`
        + `且等于变量数 ${result.variableCount}，所以解唯一。`,
    },
    none: {
      label: '无解',
      badgeClass: 'danger',
      summary: (result) => `增广矩阵的秩 ${result.augmentedRank} 大于`
        + `系数矩阵的秩 ${result.rank}，方程组不相容。`,
    },
    infinite: {
      label: '无穷多解',
      badgeClass: 'warn',
      summary: (result) => `系数矩阵的秩 ${result.rank} 小于变量数`
        + ` ${result.variableCount}，有 ${result.freeVariableCount} 个自由变量。`,
    },
  });

  function linearExpressionHtml(component) {
    let html = '';
    const hasConstant = !component.constant.isZero() || component.terms.length === 0;
    if (hasConstant) html += fractionHtml(component.constant);

    component.terms.forEach((term) => {
      const negative = term.coefficient.n < 0n;
      const absolute = term.coefficient.abs();
      const coefficient = absolute.isOne() ? '' : fractionHtml(absolute);
      const parameter = `t${term.paramIndex + 1}`;

      if (html === '') {
        html += negative ? '−' : '';
      } else {
        html += negative ? ' − ' : ' + ';
      }
      html += coefficient + (coefficient ? '&thinsp;' : '') + parameter;
    });

    return html || '0';
  }

  class ResultView {
    constructor() {
      this.elements = {
        panel: byId('result-panel'),
        empty: byId('result-empty'),
        content: byId('result-content'),
        badge: byId('result-badge'),
        summary: byId('result-summary'),
        stats: byId('result-stats'),
        solution: byId('solution-block'),
        rref: byId('rref-block'),
        verification: byId('verification-block'),
      };
    }

    isVisible() {
      return !this.elements.content.hidden;
    }

    hide() {
      this.elements.empty.hidden = false;
      this.elements.content.hidden = true;
      delete this.elements.panel.dataset.status;
    }

    render(result) {
      const meta = STATUS_META[result.status];

      this.elements.empty.hidden = true;
      this.elements.content.hidden = false;
      this.elements.panel.dataset.status = result.status;
      this.elements.badge.className = `badge ${meta.badgeClass}`;
      this.elements.badge.textContent = meta.label;
      this.elements.summary.textContent = meta.summary(result);

      this.renderStats(result);
      this.renderSolution(result);
      this.renderRref(result);
      this.renderVerification(result);
    }

    renderStats(result) {
      const stats = [
        ['变量数', result.variableCount],
        ['方程数', result.equationCount],
        ['系数矩阵秩', result.rank],
        ['增广矩阵秩', result.augmentedRank],
      ];
      if (result.status === 'infinite') {
        stats.push(['自由变量', result.freeVariableCount]);
      }

      this.elements.stats.innerHTML = stats.map(([label, value]) => `
        <div class="stat">
          <span class="stat-label">${label}</span>
          <span class="stat-value">${value}</span>
        </div>
      `).join('');
    }

    renderSolution(result) {
      if (result.status === 'unique') {
        this.elements.solution.innerHTML = `
          <div class="math-heading">解向量</div>
          <div class="solution-vector">
            <span class="math-symbol">x =</span>
            ${vectorHtml(result.solution)}
          </div>
        `;
        return;
      }

      if (result.status === 'none') {
        this.elements.solution.innerHTML = `
          <div class="math-heading">矛盾方程</div>
          <div class="contradiction">0 = ${fractionHtml(result.contradiction.value)}</div>
          <p class="demo-note">行最简形中出现了“0 = 非零常数”，因此无解。</p>
        `;
        return;
      }

      const solutionLines = result.components.map((component) => `
        <div class="solution-line">
          x${component.variable + 1} = ${linearExpressionHtml(component)}
        </div>
      `).join('');

      const freeNames = result.freeVariables
        .map((item) => `x${item.variable + 1}`)
        .join('、');
      const paramNames = result.freeVariables
        .map((item) => `t${item.paramIndex + 1}`)
        .join('、');

      const basisTerms = result.nullBasis.map((vector, index) => `
        <span class="decomp-term">+ t${index + 1} ${vectorHtml(vector)}</span>
      `).join('');

      this.elements.solution.innerHTML = `
        <div class="math-heading">参数化通解</div>
        <div class="solution-lines">${solutionLines}</div>
        <p class="demo-note">
          自由变量：${freeNames}；参数 ${paramNames} 可取任意实数。
        </p>
        <div class="decomposition">
          <span class="math-symbol">x =</span>
          ${vectorHtml(result.particular)}
          ${basisTerms}
        </div>
        <p class="demo-note">等价写法：特解 + 零空间基向量的线性组合。</p>
      `;
    }

    renderRref(result) {
      const pivotLabels = result.pivots
        .map((column) => (column < result.variableCount
          ? `第 ${column + 1} 列`
          : '常数列'))
        .join('、');

      this.elements.rref.innerHTML = `
        <div class="math-heading">行最简形</div>
        <div class="matrix-scroll">
          ${matrixHtml(result.reduced, { augmentedAt: result.variableCount })}
        </div>
        <p class="demo-note">
          主元位置：${pivotLabels || '无'}；系数矩阵秩 ${result.rank}，
          增广矩阵秩 ${result.augmentedRank}。
        </p>
      `;
    }

    renderVerification(result) {
      if (result.status === 'none') {
        this.elements.verification.innerHTML = `
          <div class="verify-box warn">
            <p class="verify-title">方程组不相容，无法代回求数值解</p>
            <p class="demo-note">${result.verification.messages
              .map((message) => escapeHtml(message)).join(' ')}</p>
          </div>
        `;
        return;
      }

      const passed = result.verification.passed;
      const className = passed ? 'pass' : 'fail';
      const title = passed ? '✓ 代回验证通过' : '× 代回验证未通过';

      if (result.status === 'unique') {
        this.elements.verification.innerHTML = `
          <div class="verify-box ${className}">
            <p class="verify-title">${title}</p>
            <p class="demo-note">${escapeHtml(result.verification.message)}</p>
            <div class="verify-vectors">
              <span class="verify-item">A·x = ${vectorHtml(result.verification.product)}</span>
              <span class="verify-sep">=</span>
              <span class="verify-item">b = ${vectorHtml(result.verification.constants)}</span>
            </div>
          </div>
        `;
        return;
      }

      this.elements.verification.innerHTML = `
        <div class="verify-box ${className}">
          <p class="verify-title">${title}</p>
          <p class="demo-note">
            ${escapeHtml(result.verification.message)}
            共验证 ${result.verification.basisProducts.length} 个零空间基向量。
          </p>
          <div class="verify-vectors">
            <span class="verify-item">A·x0 = ${vectorHtml(result.verification.product)}</span>
            <span class="verify-sep">=</span>
            <span class="verify-item">b = ${vectorHtml(result.verification.constants)}</span>
          </div>
        </div>
      `;
    }
  }

  UI.ResultView = ResultView;
})(window.HA = window.HA || {});
