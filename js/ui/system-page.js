/**
 * 线性方程组页面控制器：连接输入、求解、结果、步骤和动画。
 */
(function (HA) {
  'use strict';

  const UI = HA.UI = HA.UI || {};
  const { byId } = UI.dom;
  const { InputError, parseCoefficientGrid } = HA.Validate;
  const { analyzeSystem } = HA.SystemSolver;

  const EXAMPLES = Object.freeze({
    unique: {
      variables: 3,
      rows: [
        ['2', '1', '-1', '8'],
        ['-3', '-1', '2', '-11'],
        ['-2', '1', '2', '-3'],
      ],
    },
    none: {
      variables: 3,
      rows: [
        ['1', '2', '3', '4'],
        ['2', '4', '6', '9'],
      ],
    },
    infinite: {
      variables: 3,
      rows: [
        ['1', '2', '0', '3'],
        ['0', '1', '1', '2'],
      ],
    },
    fractions: {
      variables: 2,
      rows: [
        ['1/2', '1/3', '1'],
        ['1/4', '-1/3', '0'],
      ],
    },
  });

  class SystemPage {
    constructor() {
      this.elements = {
        solve: byId('solve-button'),
        clear: byId('clear-button'),
        status: byId('input-status'),
        error: byId('input-error'),
        resultPanel: byId('result-panel'),
        examples: Array.from(document.querySelectorAll('[data-example]')),
      };

      this.grid = new UI.CoefficientGrid({
        onChange: () => {
          this.clearError();
          this.markDirty();
        },
        onSolve: () => this.solve(),
      });

      this.resultView = new UI.ResultView();
      this.animation = new UI.AnimationPlayer();
      this.stepsView = new UI.StepsView();

      this.bind();
      this.tryDemo();
    }

    bind() {
      this.elements.solve.addEventListener('click', () => this.solve());
      this.elements.clear.addEventListener('click', () => this.clear());

      this.elements.examples.forEach((button) => {
        button.addEventListener('click', () => {
          const key = button.dataset.example;
          if (Object.prototype.hasOwnProperty.call(EXAMPLES, key)) {
            this.applyExample(key);
          }
        });
      });
    }

    clearError() {
      this.elements.error.hidden = true;
      this.elements.error.textContent = '';
      this.grid.clearInvalid();
    }

    showError(error) {
      this.elements.error.hidden = false;
      this.elements.error.textContent = error instanceof InputError
        ? error.message
        : `计算失败：${error && error.message ? error.message : '未知错误'}`;

      if (!(error instanceof InputError)) console.error(error);

      if (error instanceof InputError
        && Number.isInteger(error.row)
        && Number.isInteger(error.column)) {
        this.grid.markInvalid(error.row, error.column);
      }
    }

    hideAll() {
      this.resultView.hide();
      this.animation.hide();
      this.stepsView.hide();
    }

    markDirty() {
      if (this.resultView.isVisible()) {
        this.hideAll();
        this.elements.status.textContent = '输入已修改，请重新求解';
        return;
      }

      if (this.elements.status.textContent.startsWith('已求解')) {
        this.elements.status.textContent = '输入已修改，请重新求解';
      }
    }

    solve() {
      this.clearError();

      try {
        const values = this.grid.getValues();
        const parsed = parseCoefficientGrid(values, this.grid.getColumnCount());
        const result = analyzeSystem(parsed.matrix);

        this.resultView.render(result);
        this.stepsView.render(result.steps, result.variableCount);
        this.animation.start(result);

        this.elements.status.textContent =
          `已求解：${parsed.matrix.rows} 个方程，${result.variableCount} 个变量`;

        if (window.matchMedia('(max-width: 960px)').matches) {
          this.elements.resultPanel.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }
      } catch (error) {
        this.hideAll();
        this.elements.status.textContent = '';
        this.showError(error);
      }
    }

    clear() {
      this.grid.reset();
      this.clearError();
      this.hideAll();
      this.elements.status.textContent = '';
      this.grid.focusFirst();
    }

    applyExample(key) {
      const example = EXAMPLES[key];
      this.grid.setExample(example);
      this.clearError();
      this.hideAll();
      this.elements.status.textContent = '';
      this.solve();
    }

    tryDemo() {
      const requested = new URLSearchParams(window.location.search).get('demo');
      if (requested && Object.prototype.hasOwnProperty.call(EXAMPLES, requested)) {
        this.applyExample(requested);
      }
    }
  }

  let instance = null;

  UI.SystemPage = Object.freeze({
    init() {
      if (!instance) instance = new SystemPage();
    },
  });
})(window.HA = window.HA || {});
