/**
 * 导数工具：界面绑定与展示。解析和求导逻辑在 derivative-core.js。
 */
(function (HA) {
  'use strict';

  const { byId } = HA.UI.dom;
  const {
    derive,
    tangent,
    parsePoint,
    formatDisplay,
    DerivativeError,
  } = HA.Analysis.Derivative;

  const EXAMPLE = 'x^2';

  class DerivativePage {
    constructor() {
      this.result = null;
      this.elements = {
        input: byId('function-input'),
        derive: byId('derive-button'),
        clear: byId('clear-derivative-button'),
        example: byId('example-derivative-button'),
        status: byId('derivative-status'),
        error: byId('derivative-error'),
        panel: byId('derivative-result-panel'),
        empty: byId('derivative-empty'),
        content: byId('derivative-content'),
        functionDisplay: byId('function-display'),
        derivativeDisplay: byId('derivative-display'),
        pointDisplay: byId('point-display'),
        slopeDisplay: byId('slope-display'),
        tangentDisplay: byId('tangent-display'),
        plotPanel: byId('derivative-plot-panel'),
        plot: byId('function-plot'),
        tangentNote: byId('plot-tangent-note'),
        tangentNoteEquation: byId('plot-tangent-note-equation'),
        slider: byId('x0-slider'),
        x0Input: byId('x0-input'),
        keypadButtons: Array.from(
          document.querySelectorAll('.function-keypad .keypad-button'),
        ),
      };

      this.bind();
    }

    bind() {
      this.elements.derive.addEventListener('click', () => this.run());
      this.elements.clear.addEventListener('click', () => this.clear());
      this.elements.example.addEventListener('click', () => this.applyExample());

      this.elements.input.addEventListener('input', () => {
        this.clearError();
        this.markDirty();
      });

      this.elements.input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.isComposing) {
          event.preventDefault();
          this.run();
        }
      });

      this.elements.slider.addEventListener('input', () => {
        this.elements.x0Input.value = formatDisplay(Number(this.elements.slider.value));
        if (this.result) this.updateTangent();
      });

      this.elements.x0Input.addEventListener('change', () => {
        this.commitX0();
      });

      this.elements.x0Input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.isComposing) {
          event.preventDefault();
          this.commitX0();
        }
      });

      this.elements.keypadButtons.forEach((button) => {
        button.addEventListener('click', () => this.insertKey(button));
      });
    }

    commitX0() {
      if (!this.result) return;

      this.clearError();
      try {
        const parsed = parsePoint(this.elements.x0Input.value);
        const x0 = Number(parsed.toFixed(3));

        if (!Number.isFinite(x0) || x0 < -10 || x0 > 10) {
          throw new DerivativeError('x0 需在 -10 到 10 之间。');
        }

        this.elements.slider.value = String(x0);
        this.elements.x0Input.value = formatDisplay(x0);
        this.updateTangent();
      } catch (error) {
        this.showError(error);
        this.elements.x0Input.focus();
        this.elements.x0Input.select();
      }
    }

    insertKey(button) {
      const input = this.elements.input;
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? start;
      const selected = input.value.slice(start, end);
      const hasSelection = selected.length > 0;
      const empty = input.value.trim() === '';

      let token = '';
      let caretOffset = 0;

      if (button.dataset.exponent !== undefined) {
        const exponent = button.dataset.exponent;
        if (hasSelection) {
          token = `(${selected})^${exponent}`;
          caretOffset = token.length;
        } else if (empty) {
          token = `x^${exponent}`;
          caretOffset = token.length;
        } else {
          token = `^${exponent}`;
          caretOffset = token.length;
        }
      } else if (button.dataset.base !== undefined) {
        token = hasSelection ? `e^(${selected})` : 'e^';
        caretOffset = token.length;
      } else if (button.dataset.fn !== undefined) {
        token = `${button.dataset.fn}(${selected})`;
        caretOffset = hasSelection
          ? token.length
          : button.dataset.fn.length + 1;
      } else if (button.hasAttribute('data-parens')) {
        token = hasSelection ? `(${selected})` : '()';
        caretOffset = hasSelection ? token.length : 1;
      } else {
        return;
      }

      input.setRangeText(token, start, end, 'end');
      const caret = start + caretOffset;
      input.setSelectionRange(caret, caret);
      input.focus();
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }

    run() {
      this.clearError();

      try {
        this.result = derive(this.elements.input.value);
        this.elements.empty.hidden = true;
        this.elements.content.hidden = false;
        this.elements.plotPanel.hidden = false;
        this.elements.slider.disabled = false;
        this.elements.x0Input.disabled = false;
        this.elements.x0Input.value = formatDisplay(Number(this.elements.slider.value));
        this.elements.panel.dataset.status = 'parsed';

        this.elements.functionDisplay.textContent = this.result.inputText;
        this.elements.derivativeDisplay.textContent = this.result.derivativeText;
        this.updateTangent();
      } catch (error) {
        this.hideResults();
        this.showError(error);
      }
    }

    updateTangent() {
      if (!this.result) return;

      const x0 = Number(this.elements.slider.value);
      this.clearError();

      try {
        const tangentResult = tangent(this.result.ast, this.result.derivative, x0);
        this.elements.pointDisplay.textContent = tangentResult.pointText;
        this.elements.slopeDisplay.textContent = tangentResult.slopeText;
        this.elements.tangentDisplay.textContent = tangentResult.equation;
        this.elements.tangentNoteEquation.textContent = tangentResult.equation;
        this.elements.tangentNote.hidden = false;
        this.elements.status.textContent = `x0 = ${formatDisplay(x0)}；切线已更新`;

        try {
          HA.Analysis.DerivativePlot.render(
            this.elements.plot,
            this.result.ast,
            tangentResult,
          );
        } catch (error) {
          this.elements.plot.innerHTML = '';
          console.error(error);
        }
      } catch (error) {
        this.elements.pointDisplay.textContent = '—';
        this.elements.slopeDisplay.textContent = '—';
        this.elements.tangentDisplay.textContent = '无定义';
        this.elements.tangentNote.hidden = true;
        this.elements.status.textContent = `x0 = ${formatDisplay(x0)} 处无定义`;
        this.showError(error);

        try {
          HA.Analysis.DerivativePlot.render(
            this.elements.plot,
            this.result.ast,
            null,
          );
        } catch (plotError) {
          this.elements.plot.innerHTML = '';
          console.error(plotError);
        }
      }
    }

    hideResults() {
      this.result = null;
      this.elements.empty.hidden = false;
      this.elements.content.hidden = true;
      this.elements.plotPanel.hidden = true;
      this.elements.plot.innerHTML = '';
      this.elements.tangentNote.hidden = true;
      this.elements.slider.disabled = true;
      this.elements.slider.value = '0';
      this.elements.x0Input.disabled = true;
      this.elements.x0Input.value = '0';
      this.elements.status.textContent = '';
      delete this.elements.panel.dataset.status;
    }

    markDirty() {
      if (!this.elements.content.hidden || this.result) {
        this.hideResults();
        this.elements.status.textContent = '输入已修改，请重新计算';
        return;
      }

      if (this.elements.status.textContent) {
        this.elements.status.textContent = '输入已修改，请重新计算';
      }
    }

    clearError() {
      this.elements.error.hidden = true;
      this.elements.error.textContent = '';
    }

    showError(error) {
      this.elements.error.hidden = false;
      this.elements.error.textContent = error instanceof DerivativeError
        ? error.message
        : `计算失败：${error && error.message ? error.message : '未知错误'}`;

      if (!(error instanceof DerivativeError)) console.error(error);
    }

    clear() {
      this.elements.input.value = '';
      this.clearError();
      this.hideResults();
      this.elements.input.focus();
    }

    applyExample() {
      this.elements.input.value = EXAMPLE;
      this.elements.slider.value = '0';
      this.elements.x0Input.value = '0';
      this.clearError();
      this.run();
    }

    tryDemo() {
      if (new URLSearchParams(window.location.search).get('demo') === 'basic') {
        this.applyExample();
      }
    }
  }

  function boot() {
    HA.UI.theme.init();
    const page = new DerivativePage();
    page.tryDemo();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.HA = window.HA || {});
