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
    setParam,
    getParams,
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
        playButton: byId('play-button'),
        playSpeed: byId('play-speed'),
        playSpeedLabel: byId('play-speed-label'),
        paramInput: byId('param-input'),
        paramSlider: byId('param-slider'),
        paramAuto: byId('param-auto'),
        paramMin: byId('param-min'),
        paramMax: byId('param-max'),
        plotZoom: byId('plot-zoom'),
        plotZoomLabel: byId('plot-zoom-label'),
      };

      this.play = { on: false, dir: 1, raf: 0, last: 0, acc: 0 };
      this.paramDir = 1;
      this.view = { cx: 0, cy: 0, span: 20, manual: false };
      this.lastTangent = null;
      this.dragState = null;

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

      /* ---------------- 参数 a ---------------- */
      this.elements.paramSlider.addEventListener('input', () => {
        this.applyParam(Number(this.elements.paramSlider.value), { quiet: true });
      });
      this.elements.paramInput.addEventListener('change', () => {
        this.commitParamInput();
      });
      this.elements.paramInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.isComposing) {
          event.preventDefault();
          this.commitParamInput();
        }
      });
      this.elements.paramAuto.addEventListener('change', () => this.syncLoop());

      /* ---------------- 自动播放 ---------------- */
      this.elements.playButton.addEventListener('click', () => this.togglePlay());
      this.elements.playSpeed.addEventListener('input', () => {
        this.elements.playSpeedLabel.textContent =
          Number(this.elements.playSpeed.value).toFixed(1) + '×';
      });

      /* 手动拖切点就暂停播放 */
      this.elements.slider.addEventListener('mousedown', () => this.pausePlay());
      this.elements.slider.addEventListener('touchstart', () => this.pausePlay(), { passive: true });

      /* ---------------- 画布平移 / 缩放 ---------------- */
      this.bindPlotInteraction();
      byId('plot-reset').addEventListener('click', () => this.resetView());
      byId('plot-zoom-in').addEventListener('click', () => this.zoomBy(1.5));
      byId('plot-zoom-out').addEventListener('click', () => this.zoomBy(1 / 1.5));

      if (this.elements.plotZoom) this.elements.plotZoom.addEventListener('input', () => {
        if (!this.result) return;
        const Plot = HA.Analysis.DerivativePlot;
        const logZoom = Number(this.elements.plotZoom.value);
        this.view.manual = true;
        this.view.span = Plot.clampSpan(Plot.DEFAULT_SPAN / Math.pow(10, logZoom));
        this.renderPlot();
      });
    }

    /* ---------------- 视图 ---------------- */

    bindPlotInteraction() {
      const svg = this.elements.plot;
      if (!svg) return;

      const toUnits = () => this.view.span / HA.Analysis.DerivativePlot.PLOT_WIDTH;

      svg.addEventListener('pointerdown', (event) => {
        if (!this.result) return;
        this.pausePlay();
        this.view.manual = true;
        this.dragState = { x: event.clientX, y: event.clientY };
        svg.setPointerCapture(event.pointerId);
        svg.classList.add('dragging');
      });

      svg.addEventListener('pointermove', (event) => {
        if (!this.dragState) return;
        const unit = toUnits();
        this.view.cx -= (event.clientX - this.dragState.x) * unit;
        this.view.cy += (event.clientY - this.dragState.y) * unit;
        this.dragState = { x: event.clientX, y: event.clientY };
        this.renderPlot();
      });

      const endDrag = (event) => {
        if (!this.dragState) return;
        this.dragState = null;
        svg.classList.remove('dragging');
        try { svg.releasePointerCapture(event.pointerId); } catch (error) { /* 忽略 */ }
      };
      svg.addEventListener('pointerup', endDrag);
      svg.addEventListener('pointercancel', endDrag);

      svg.addEventListener('wheel', (event) => {
        if (!this.result) return;
        event.preventDefault();
        this.pausePlay();
        this.view.manual = true;

        const Plot = HA.Analysis.DerivativePlot;
        const rect = svg.getBoundingClientRect();
        const px = (event.clientX - rect.left) * (Plot.WIDTH / rect.width);
        const py = (event.clientY - rect.top) * (Plot.HEIGHT / rect.height);
        const fx = (px - Plot.MARGIN.left) / Plot.PLOT_WIDTH;
        const fy = (py - Plot.MARGIN.top) / Plot.PLOT_HEIGHT;

        const xUnder = this.view.cx + (fx - 0.5) * this.view.span;
        const yUnder = this.view.cy - (fy - 0.5) * this.view.span;

        const factor = Math.exp(event.deltaY * 0.0012);
        const nextSpan = Plot.clampSpan(this.view.span * factor);

        this.view.span = nextSpan;
        this.view.cx = xUnder - (fx - 0.5) * nextSpan;
        this.view.cy = yUnder + (fy - 0.5) * nextSpan;
        this.renderPlot();
      }, { passive: false });
    }

    syncZoomUi() {
      if (!this.elements.plotZoom) return;
      const Plot = HA.Analysis.DerivativePlot;
      const zoom = Plot.DEFAULT_SPAN / this.view.span;
      const logZoom = Math.log10(Math.max(1e-6, zoom));
      this.elements.plotZoom.value = String(Math.max(-2, Math.min(2, logZoom)));
      const text = zoom >= 100 ? zoom.toFixed(0) : zoom >= 10 ? zoom.toFixed(1) : zoom.toFixed(2);
      this.elements.plotZoomLabel.textContent = text + '×';
    }

    zoomBy(factor) {
      const Plot = HA.Analysis.DerivativePlot;
      this.view.manual = true;
      this.view.span = Plot.clampSpan(this.view.span / factor);
      this.renderPlot();
    }

    resetView() {
      this.view = { cx: 0, cy: 0, span: HA.Analysis.DerivativePlot.DEFAULT_SPAN, manual: false };
      if (this.result) this.updateTangent();
      else this.renderPlot();
      this.syncZoomUi();
    }

    renderPlot() {
      if (!this.result) return;
      try {
        HA.Analysis.DerivativePlot.render(
          this.elements.plot,
          this.result.ast,
          this.lastTangent,
          this.view,
        );
        this.syncZoomUi();
      } catch (error) {
        this.elements.plot.innerHTML = '';
        console.error(error);
      }
    }

    /* ---------------- 参数 ---------------- */

    applyParam(value, options) {
      const quiet = !!(options && options.quiet);
      const number = Number(value);

      if (!Number.isFinite(number)) {
        if (!quiet) this.showError(new DerivativeError('参数 a 需要是数字。'));
        return false;
      }

      try {
        setParam('a', number);
      } catch (error) {
        this.showError(error);
        return false;
      }

      if (document.activeElement !== this.elements.paramInput) {
        this.elements.paramInput.value = formatDisplay(number);
      }
      const sliderValue = Math.max(-10, Math.min(10, number));
      this.elements.paramSlider.value = String(sliderValue);

      if (quiet) return true;

      if (this.result) this.updateTangent();
      return true;
    }

    commitParamInput() {
      const text = String(this.elements.paramInput.value || '').trim();
      if (!text) return;
      this.clearError();
      const ok = this.applyParam(text);
      if (ok) this.updateTangent();
    }

    /* ---------------- 自动播放 ---------------- */

    togglePlay() {
      if (!this.result) return;
      if (this.play.on) this.pausePlay();
      else this.startPlay();
    }

    startPlay() {
      if (!this.result) return;
      this.play.on = true;
      this.play.dir = 1;
      this.play.last = 0;
      this.elements.playButton.textContent = '⏸ 暂停';
      this.elements.playButton.classList.add('active');
      this.syncLoop();
    }

    pausePlay() {
      this.play.on = false;
      this.elements.playButton.textContent = '▶ 自动播放切点';
      this.elements.playButton.classList.remove('active');
      this.syncLoop();
    }

    syncLoop() {
      const shouldRun = this.play.on || this.elements.paramAuto.checked;
      if (shouldRun && !this.play.raf) {
        this.play.raf = requestAnimationFrame((time) => this.tick(time));
      }
      if (!shouldRun) this.play.last = 0;
    }

    tick(time) {
      this.play.raf = 0;

      const dt = this.play.last ? Math.min(0.12, (time - this.play.last) / 1000) : 0;
      this.play.last = time;

      const speed = Number(this.elements.playSpeed.value) || 1;

      /* 切点自动移动（-10 ~ 10 往返） */
      if (this.play.on && this.result) {
        let x = Number(this.elements.slider.value) + this.play.dir * speed * dt;
        if (x >= 10) { x = 10; this.play.dir = -1; }
        if (x <= -10) { x = -10; this.play.dir = 1; }
        this.elements.slider.value = String(x);
        this.elements.x0Input.value = formatDisplay(Number(x.toFixed(3)));
      }

      /* 参数自动变化（min ~ max 往返） */
      if (this.elements.paramAuto.checked) {
        const min = Number(this.elements.paramMin.value);
        const max = Number(this.elements.paramMax.value);

        if (Number.isFinite(min) && Number.isFinite(max) && max > min) {
          const current = Number(getParams().a);
          let next = current + this.paramDir * speed * dt;
          if (next >= max) { next = max; this.paramDir = -1; }
          if (next <= min) { next = min; this.paramDir = 1; }
          this.applyParam(next, { quiet: true });
        }
      }

      /* 绘制节流：约 25fps */
      this.play.acc += dt;
      if (this.play.acc >= 0.04) {
        this.play.acc = 0;
        if (this.result) this.updateTangent(true);
      }

      this.syncLoop();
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
        this.elements.playButton.disabled = false;
        this.view = { cx: 0, cy: 0, span: 20, manual: false };
        this.elements.panel.dataset.status = 'parsed';

        this.elements.functionDisplay.textContent = this.result.inputText;
        this.elements.derivativeDisplay.textContent = this.result.derivativeText;
        this.updateTangent();
      } catch (error) {
        this.hideResults();
        this.showError(error);
      }
    }

    updateTangent(quiet) {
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
        this.lastTangent = tangentResult;

        /* 自动缩放：切点超出默认视口时放大跨度（不移动中心），
           超过 5000 就不再自动缩，避免整张图变成一条竖线。 */
        const Plot = HA.Analysis.DerivativePlot;
        if (!this.view.manual) {
          const y = Math.abs(tangentResult.y0);
          this.view.cx = 0;
          this.view.cy = 0;
          this.view.span = y > Plot.DEFAULT_SPAN / 2 && y <= 5000
            ? Math.min(5000, Math.max(Plot.DEFAULT_SPAN, y * 2.4))
            : Plot.DEFAULT_SPAN;
        }

        this.renderPlot();
      } catch (error) {
        this.elements.pointDisplay.textContent = '—';
        this.elements.slopeDisplay.textContent = '—';
        this.elements.tangentDisplay.textContent = '无定义';
        this.elements.tangentNote.hidden = true;
        this.elements.status.textContent = `x0 = ${formatDisplay(x0)} 处无定义`;
        if (quiet) this.clearError();
        else this.showError(error);

        this.lastTangent = null;
        this.renderPlot();
      }
    }

    hideResults() {
      this.pausePlay();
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
      this.elements.playButton.disabled = true;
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
