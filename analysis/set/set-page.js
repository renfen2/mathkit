/**
 * 有限集合编辑器：只负责界面绑定与展示，解析逻辑在 set-core.js。
 */
(function (HA) {
  'use strict';

  const { byId } = HA.UI.dom;
  const {
    parseSet,
    formatSet,
    cardinality,
    analyze,
    canShowPowerset,
    powerset,
    cartesianProduct,
    formatPair,
    SetInputError,
  } = HA.Analysis.Sets;

  const EXAMPLE = Object.freeze({
    a: '1 2 3 a',
    b: '{1 2 3 a b}',
  });

  class SetPage {
    constructor() {
      this.elements = {
        inputA: byId('set-a'),
        inputB: byId('set-b'),
        parse: byId('parse-set-button'),
        clear: byId('clear-set-button'),
        example: byId('example-set-button'),
        status: byId('set-status'),
        error: byId('set-error'),
        results: byId('set-results'),
        summary: byId('set-result-summary'),
        valueA: byId('set-value-a'),
        valueB: byId('set-value-b'),
        cardinalityA: byId('set-cardinality-a'),
        cardinalityB: byId('set-cardinality-b'),
        disclosures: Array.from(document.querySelectorAll('.set-disclosure')),
        opIntersectionValue: byId('op-intersection-value'),
        opIntersectionCount: byId('op-intersection-count'),
        opUnionValue: byId('op-union-value'),
        opUnionCount: byId('op-union-count'),
        opDifferenceValue: byId('op-difference-value'),
        opDifferenceCount: byId('op-difference-count'),
        opSymmetricValue: byId('op-symmetric-value'),
        opSymmetricCount: byId('op-symmetric-count'),
        relationASubsetB: byId('relation-a-subset-b'),
        relationBSubsetA: byId('relation-b-subset-a'),
        relationEqual: byId('relation-equal'),
        relationDisjoint: byId('relation-disjoint'),
        powersetCount: byId('powerset-count'),
        powersetList: byId('powerset-list'),
        powersetWarning: byId('powerset-warning'),
        cartesianCount: byId('cartesian-count'),
        cartesianList: byId('cartesian-list'),
        cartesianEmpty: byId('cartesian-empty'),
        vennCaption: byId('venn-caption'),
        vennClear: byId('venn-clear'),
        vennRegions: {
          intersection: byId('venn-region-intersection'),
          union: byId('venn-region-union'),
          aOnly: byId('venn-region-a-only'),
          bOnly: byId('venn-region-b-only'),
        },
        operationCards: Array.from(document.querySelectorAll('.set-op-card[data-operation]')),
      };

      this.activeOperation = null;
      this.bind();
    }

    bind() {
      this.elements.parse.addEventListener('click', () => this.parse());
      this.elements.clear.addEventListener('click', () => this.clear());
      this.elements.example.addEventListener('click', () => this.applyExample());

      [this.elements.inputA, this.elements.inputB].forEach((input) => {
        input.addEventListener('input', () => {
          this.clearError();
          this.markDirty();
        });
      });

      this.elements.inputA.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.isComposing) {
          event.preventDefault();
          this.elements.inputB.focus();
        }
      });

      this.elements.inputB.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.isComposing) {
          event.preventDefault();
          this.parse();
        }
      });

      this.elements.operationCards.forEach((card) => {
        card.addEventListener('click', () => {
          const operation = card.dataset.operation;
          this.setVenn(this.activeOperation === operation ? null : operation);
        });
      });

      this.elements.vennClear.addEventListener('click', () => this.setVenn(null));
    }

    parse() {
      this.clearError();

      try {
        const a = parseSet(this.elements.inputA.value, '集合 A');
        const b = parseSet(this.elements.inputB.value, '集合 B');
        this.render(a, b);
        this.elements.status.textContent =
          `已解析：|A| = ${a.length}，|B| = ${b.length}`;
      } catch (error) {
        this.hideResults();
        this.showError(error);
      }
    }

    render(a, b) {
      this.elements.results.hidden = false;
      this.elements.results.dataset.status = 'parsed';
      this.elements.disclosures.forEach((details) => {
        details.open = false;
      });

      this.elements.valueA.textContent = formatSet(a);
      this.elements.valueB.textContent = formatSet(b);
      this.elements.cardinalityA.textContent = `|A| = ${cardinality(a)}`;
      this.elements.cardinalityB.textContent = `|B| = ${cardinality(b)}`;

      this.elements.summary.textContent = '集合 A 与 B 已解析。';

      const analysis = analyze(a, b);
      this.renderOperations(analysis);
      this.renderRelations(analysis);
      this.renderPowerset(a);
      this.renderCartesian(a, b);
      this.setVenn(null);
    }

    renderOperations(analysis) {
      this.setOperation(
        this.elements.opIntersectionValue,
        this.elements.opIntersectionCount,
        analysis.intersection,
      );
      this.setOperation(
        this.elements.opUnionValue,
        this.elements.opUnionCount,
        analysis.union,
      );
      this.setOperation(
        this.elements.opDifferenceValue,
        this.elements.opDifferenceCount,
        analysis.difference,
      );
      this.setOperation(
        this.elements.opSymmetricValue,
        this.elements.opSymmetricCount,
        analysis.symmetricDifference,
      );
    }

    setOperation(valueElement, countElement, elements) {
      valueElement.textContent = formatSet(elements);
      countElement.textContent = `${cardinality(elements)} 个元素`;
    }

    renderRelations(analysis) {
      this.setRelation(
        this.elements.relationASubsetB,
        analysis.relations.aSubsetB,
        'A 的所有元素都在 B 中',
        '存在 A 中元素不在 B 中',
      );
      this.setRelation(
        this.elements.relationBSubsetA,
        analysis.relations.bSubsetA,
        'B 的所有元素都在 A 中',
        '存在 B 中元素不在 A 中',
      );
      this.setRelation(
        this.elements.relationEqual,
        analysis.relations.equal,
        '两个集合元素完全相同',
        '两个集合元素不同',
      );
      this.setRelation(
        this.elements.relationDisjoint,
        analysis.relations.disjoint,
        'A 与 B 没有公共元素',
        'A 与 B 有公共元素',
      );
    }

    setRelation(card, passed, trueText, falseText) {
      card.classList.toggle('is-true', passed);
      card.classList.toggle('is-false', !passed);
      card.querySelector('.relation-status').textContent = passed ? '成立' : '不成立';
      card.querySelector('.relation-detail').textContent = passed ? trueText : falseText;
    }

    renderPowerset(a) {
      const list = this.elements.powersetList;
      const warning = this.elements.powersetWarning;
      list.replaceChildren();

      if (!canShowPowerset(a)) {
        this.elements.powersetCount.textContent = `|A| = ${a.length}`;
        list.hidden = true;
        warning.hidden = false;
        warning.textContent = `元素过多，不支持展示幂集（|A| = ${a.length}）。`;
        return;
      }

      const subsets = powerset(a);
      this.elements.powersetCount.textContent = `${subsets.length} 个子集`;
      list.hidden = false;
      warning.hidden = true;

      subsets.forEach((subset) => {
        const chip = document.createElement('span');
        chip.className = 'subset-chip';
        chip.textContent = formatSet(subset);
        list.appendChild(chip);
      });
    }

    renderCartesian(a, b) {
      const pairs = cartesianProduct(a, b);
      const list = this.elements.cartesianList;
      const empty = this.elements.cartesianEmpty;

      this.elements.cartesianCount.textContent = `${pairs.length} 个有序对`;
      list.replaceChildren();

      if (pairs.length === 0) {
        list.hidden = true;
        empty.hidden = false;
        return;
      }

      list.hidden = false;
      empty.hidden = true;

      pairs.forEach((pair) => {
        const chip = document.createElement('span');
        chip.className = 'tuple-chip';
        chip.textContent = formatPair(pair);
        list.appendChild(chip);
      });
    }

    setVenn(operation) {
      this.activeOperation = operation || null;

      Object.values(this.elements.vennRegions).forEach((region) => {
        region.classList.remove('is-active');
      });
      this.elements.operationCards.forEach((card) => {
        card.classList.remove('is-active');
        card.setAttribute('aria-pressed', 'false');
      });

      if (!operation) {
        this.elements.vennClear.disabled = true;
        this.elements.vennCaption.textContent =
          '尚未选择运算。点击“二元运算”卡片查看高亮。';
        return;
      }

      const regionsByOperation = {
        intersection: ['intersection'],
        union: ['union'],
        difference: ['aOnly'],
        symmetric: ['aOnly', 'bOnly'],
      };
      const regions = regionsByOperation[operation] || [];
      regions.forEach((key) => {
        this.elements.vennRegions[key].classList.add('is-active');
      });

      const card = this.elements.operationCards.find(
        (item) => item.dataset.operation === operation,
      );
      if (card) {
        card.classList.add('is-active');
        card.setAttribute('aria-pressed', 'true');
      }

      const captions = {
        intersection: '交集 A ∩ B：高亮两个圆重叠的部分。',
        union: '并集 A ∪ B：高亮属于 A 或属于 B 的全部区域。',
        difference: '差集 A − B：高亮属于 A 但不属于 B 的部分。',
        symmetric: '对称差 A △ B：高亮只属于 A 或只属于 B 的部分。',
      };
      this.elements.vennCaption.textContent = captions[operation] || '';
      this.elements.vennClear.disabled = false;
    }

    hideResults() {
      this.elements.results.hidden = true;
      delete this.elements.results.dataset.status;
      this.elements.disclosures.forEach((details) => {
        details.open = false;
      });
      this.setVenn(null);
      this.elements.status.textContent = '';
    }

    markDirty() {
      if (!this.elements.results.hidden) {
        this.hideResults();
        this.elements.status.textContent = '输入已修改，请重新解析';
        return;
      }

      if (this.elements.status.textContent.startsWith('已解析')) {
        this.elements.status.textContent = '输入已修改，请重新解析';
      }
    }

    clearError() {
      this.elements.error.hidden = true;
      this.elements.error.textContent = '';
    }

    showError(error) {
      this.elements.error.hidden = false;
      this.elements.error.textContent = error instanceof SetInputError
        ? error.message
        : `解析失败：${error && error.message ? error.message : '未知错误'}`;

      if (!(error instanceof SetInputError)) console.error(error);
    }

    clear() {
      this.elements.inputA.value = '';
      this.elements.inputB.value = '';
      this.clearError();
      this.hideResults();
      this.elements.status.textContent = '';
      this.elements.inputA.focus();
    }

    applyExample() {
      this.elements.inputA.value = EXAMPLE.a;
      this.elements.inputB.value = EXAMPLE.b;
      this.clearError();
      this.parse();
    }

    tryDemo() {
      if (new URLSearchParams(window.location.search).get('demo') === 'basic') {
        this.applyExample();
      }
    }
  }

  function boot() {
    HA.UI.theme.init();
    const page = new SetPage();
    page.tryDemo();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.HA = window.HA || {});
