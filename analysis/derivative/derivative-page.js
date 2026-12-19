/**
 * 导数工具：界面绑定与展示。解析和求导逻辑在 derivative-core.js。
 */
(function (HA) {
  'use strict';

  const { byId } = HA.UI.dom;
  const {
    derive,
    deriveParametric,
    derivePolar,
    deriveImplicit,
    formatHtml,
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
      this.mode = 'normal';
      this.elements = {
        input: byId('function-input'),
        parametricXInput: byId('parametric-x-input'),
        parametricYInput: byId('parametric-y-input'),
        polarRInput: byId('polar-r-input'),
        implicitFInput: byId('implicit-f-input'),
        derive: byId('derive-button'),
        clear: byId('clear-derivative-button'),
        example: byId('example-derivative-button'),
        status: byId('derivative-status'),
        error: byId('derivative-error'),
        panel: byId('derivative-result-panel'),
        empty: byId('derivative-empty'),
        content: byId('derivative-content'),
        summary: byId('derivative-summary'),
        resultGrid: byId('derivative-result-grid'),
        modeResultGrid: byId('mode-result-grid'),
        tangentSection: byId('derivative-tangent-section'),
        resultNote: byId('derivative-tangent-note'),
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
        paramRows: byId('param-rows'),
        plotZoom: byId('plot-zoom'),
        plotZoomLabel: byId('plot-zoom-label'),
        autoFit: byId('auto-fit'),
        inputTitle: byId('derivative-input-title'),
        modeBadge: byId('derivative-mode-badge'),
        modeButtons: Array.from(document.querySelectorAll('[data-derivative-mode]')),
        ordinaryFields: byId('ordinary-fields'),
        parametricFields: byId('parametric-fields'),
        polarFields: byId('polar-fields'),
        implicitFields: byId('implicit-fields'),
        modeNote: byId('derivative-mode-note'),
      };

      this.modeInputs = [
        this.elements.input,
        this.elements.parametricXInput,
        this.elements.parametricYInput,
        this.elements.polarRInput,
        this.elements.implicitFInput,
      ];
      this.play = { on: false, dir: 1, raf: 0, last: 0, acc: 0 };
      this.paramRows = [];
      this.paramValues = {};
      this.view = { cx: 0, cy: 0, span: 20, manual: false };
      this.lastTangent = null;
      this.dragState = null;

      this.bind();
    }

    bind() {
      this.elements.derive.addEventListener('click', () => this.run());
      this.elements.clear.addEventListener('click', () => this.clear());
      this.elements.example.addEventListener('click', () => this.applyExample());

      this.modeInputs.forEach((input) => {
        if (!input) return;
        input.addEventListener('input', () => {
          this.clearError();
          this.markDirty();
        });
        input.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' && !event.isComposing) {
            event.preventDefault();
            this.run();
          }
        });
      });

      this.elements.modeButtons.forEach((button) => {
        button.addEventListener('click', () => this.setMode(button.dataset.derivativeMode));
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
        button.addEventListener('pointerdown', () => {
          if (this.elements.input.saveSelection) this.elements.input.saveSelection();
        });
        button.addEventListener('click', () => this.insertKey(button));
      });

      /* ---------------- 参数（动态生成） ---------------- */
      this.elements.paramRows.addEventListener('input', (event) => {
        const row = event.target.closest('[data-param]');
        if (!row) return;
        const name = row.dataset.param;
        const role = event.target.dataset.role;

        if (role === 'slider') {
          this.applyParam(name, event.target.value, { quiet: true });
          this.updateTangent(true);
        } else if (role === 'auto') {
          this.syncLoop();
        }
      });

      this.elements.paramRows.addEventListener('change', (event) => {
        const row = event.target.closest('[data-param]');
        if (!row) return;
        const name = row.dataset.param;
        const role = event.target.dataset.role;

        if (role === 'value') {
          this.applyParam(name, event.target.value);
        } else if (role === 'auto') {
          this.syncLoop();
        }
      });

      this.elements.paramRows.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' || event.isComposing) return;
        const row = event.target.closest('[data-param]');
        if (!row || event.target.dataset.role !== 'value') return;
        event.preventDefault();
        this.applyParam(row.dataset.param, event.target.value);
      });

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

      if (this.elements.autoFit) {
        this.elements.autoFit.addEventListener('change', () => {
          if (!this.result) return;
          if (this.elements.autoFit.checked) this.view.manual = false;
          this.updateTangent();
        });
      }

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
      if (!this.result || this.mode !== 'normal') return;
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

    /* ---------------- 参数（动态） ---------------- */

    buildParamRows(ast) {
      const D = HA.Analysis.Derivative;
      const names = D.collectParams(ast);
      const container = this.elements.paramRows;
      this.paramRows = [];

      if (names.length === 0) {
        container.innerHTML = '<p class="param-empty">这个函数没有参数；试试 <code>a*x^2 + b*x + k 或 α*x^2</code></p>';
        return;
      }

      container.innerHTML = names.map((name) => {
        const value = Number.isFinite(this.paramValues[name]) ? this.paramValues[name] : 1;
        D.setParam(name, value);
        return `<div class="param-row" data-param="${name}">
            <label class="param-name" for="param-value-${name}">参数 ${name}</label>
            <input id="param-value-${name}" class="param-input" type="text" inputmode="decimal"
              autocomplete="off" spellcheck="false" value="${formatDisplay(value)}" data-role="value">
            <input class="control-range" type="range" min="-10" max="10" step="0.01"
              value="${Math.max(-10, Math.min(10, value))}" data-role="slider" aria-label="参数 ${name} 滑块">
            <label class="control-check"><input type="checkbox" data-role="auto"> ${name} 自动变化</label>
            <label class="control-label" for="param-min-${name}">范围</label>
            <input id="param-min-${name}" class="param-input param-input--small" type="text"
              inputmode="decimal" value="-5" data-role="min">
            <span class="control-value">~</span>
            <input id="param-max-${name}" class="param-input param-input--small" type="text"
              inputmode="decimal" value="5" data-role="max">
          </div>`;
      }).join('');

      this.paramRows = names.map((name) => {
        const row = container.querySelector(`[data-param="${name}"]`);
        return {
          name,
          row,
          value: row.querySelector('[data-role="value"]'),
          slider: row.querySelector('[data-role="slider"]'),
          auto: row.querySelector('[data-role="auto"]'),
          min: row.querySelector('[data-role="min"]'),
          max: row.querySelector('[data-role="max"]'),
          dir: 1,
        };
      });
    }

    applyParam(name, value, options) {
      const quiet = !!(options && options.quiet);
      const number = Number(value);
      const row = this.paramRows.find((item) => item.name === name);

      if (!Number.isFinite(number)) {
        if (!quiet) this.showError(new DerivativeError(`参数 ${name} 需要是数字。`));
        return false;
      }

      try {
        setParam(name, number);
      } catch (error) {
        this.showError(error);
        return false;
      }

      this.paramValues[name] = number;

      if (row) {
        if (document.activeElement !== row.value) row.value.value = formatDisplay(number);
        row.slider.value = String(Math.max(-10, Math.min(10, number)));
      }

      if (!quiet && this.result) this.updateTangent();
      return true;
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
      const shouldRun = this.play.on || this.paramRows.some((item) => item.auto.checked);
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

      /* 参数自动变化（每个参数各自 min ~ max 往返） */
      this.paramRows.forEach((item) => {
        if (!item.auto.checked) return;

        const min = Number(item.min.value);
        const max = Number(item.max.value);
        if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return;

        const current = Number.isFinite(this.paramValues[item.name])
          ? this.paramValues[item.name]
          : 1;
        let next = current + item.dir * speed * dt;
        if (next >= max) { next = max; item.dir = -1; }
        if (next <= min) { next = min; item.dir = 1; }
        this.applyParam(item.name, next, { quiet: true });
      });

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

    setMode(mode) {
      const valid = ['normal', 'parametric', 'polar', 'implicit'];
      if (!valid.includes(mode) || mode === this.mode) return;
      this.mode = mode;

      this.elements.modeButtons.forEach((button) => {
        const active = button.dataset.derivativeMode === mode;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-selected', active ? 'true' : 'false');
      });

      this.elements.ordinaryFields.hidden = mode !== 'normal';
      this.elements.parametricFields.hidden = mode !== 'parametric';
      this.elements.polarFields.hidden = mode !== 'polar';
      this.elements.implicitFields.hidden = mode !== 'implicit';

      const titles = {
        normal: '输入函数 f(x)',
        parametric: '输入参数方程',
        polar: '输入极坐标方程',
        implicit: '输入隐函数',
      };
      this.elements.inputTitle.textContent = titles[mode];
      this.elements.modeBadge.textContent = mode === 'normal' ? '第四步 · 滑块' : '求导公式';

      const notes = {
        parametric: "分别输入 x(t) 与 y(t)，按 dy/dx = y'(t)/x'(t) 计算。",
        polar: '输入 r(θ)，变量可写 θ 或 theta；按 dy/dx = (r\'(θ)sinθ + r(θ)cosθ)/(r\'(θ)cosθ − r(θ)sinθ) 计算。',
        implicit: '输入 F(x,y) 或方程，例如 x^2 + y^2 - 1 或 x^2 + y^2 = 1；先对两边关于 x 求导得到含 dy/dx 的方程，再解出 dy/dx。',
      };
      this.elements.modeNote.hidden = mode === 'normal';
      this.elements.modeNote.textContent = notes[mode] || '';

      this.clearError();
      this.hideResults();
      this.elements.status.textContent = '';
    }

    activeInputs() {
      if (this.mode === 'parametric') {
        return [this.elements.parametricXInput, this.elements.parametricYInput];
      }
      if (this.mode === 'polar') return [this.elements.polarRInput];
      if (this.mode === 'implicit') return [this.elements.implicitFInput];
      return [this.elements.input];
    }

    activeExamples() {
      if (this.mode === 'parametric') return ['t^2', 't^3'];
      if (this.mode === 'polar') return ['theta'];
      if (this.mode === 'implicit') return ['x^2 + y^2 - 1'];
      return [EXAMPLE];
    }

    insertKey(button) {
      const input = this.elements.input;
      if (input && typeof input.insertKeyButton === 'function') {
        input.insertKeyButton(button);
        return;
      }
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
        if (this.mode === 'parametric') this.runParametric();
        else if (this.mode === 'polar') this.runPolar();
        else if (this.mode === 'implicit') this.runImplicit();
        else this.runNormal();
      } catch (error) {
        this.hideResults();
        this.showError(error);
      }
    }

    runNormal() {
      this.result = derive(this.elements.input.value);
      this.elements.empty.hidden = true;
      this.elements.content.hidden = false;
      this.elements.plotPanel.hidden = false;
      this.elements.slider.disabled = false;
      this.elements.x0Input.disabled = false;
      this.elements.x0Input.value = formatDisplay(Number(this.elements.slider.value));
      this.elements.playButton.disabled = false;
      this.elements.resultGrid.hidden = false;
      this.elements.modeResultGrid.hidden = true;
      this.elements.modeResultGrid.innerHTML = '';
      this.elements.tangentSection.hidden = false;
      this.elements.resultNote.hidden = false;
      this.elements.summary.textContent = '已按变量 x 求导并计算切线。';
      this.buildParamRows(this.result.ast);
      this.view = { cx: 0, cy: 0, span: 20, manual: false };
      this.elements.panel.dataset.status = 'parsed';

      this.elements.functionDisplay.innerHTML = formatHtml(this.result.ast);
      this.elements.derivativeDisplay.innerHTML = formatHtml(this.result.derivative);
      if (window.SpecialFunctions) {
        window.SpecialFunctions.attachText(
          this.elements.resultGrid,
          `${this.result.inputText} ${this.result.derivativeText}`,
        );
      }
      this.updateTangent();
    }

    startModeResult(result, summary) {
      this.result = result;
      this.elements.empty.hidden = true;
      this.elements.content.hidden = false;
      this.elements.plotPanel.hidden = true;
      this.elements.plot.innerHTML = '';
      this.elements.resultGrid.hidden = true;
      this.elements.modeResultGrid.hidden = false;
      this.elements.tangentSection.hidden = true;
      this.elements.resultNote.hidden = true;
      this.elements.tangentNote.hidden = true;
      this.elements.slider.disabled = true;
      this.elements.x0Input.disabled = true;
      this.elements.playButton.disabled = true;
      this.pausePlay();
      this.elements.summary.textContent = summary;
      this.elements.panel.dataset.status = 'parsed';
      this.elements.status.textContent = '求导完成';
      this.renderModeResult();
    }

    runParametric() {
      const result = deriveParametric(
        this.elements.parametricXInput.value,
        this.elements.parametricYInput.value,
      );
      this.startModeResult(result, "已按参数 t 求导，dy/dx = y'(t)/x'(t)。");
    }

    runPolar() {
      const result = derivePolar(this.elements.polarRInput.value);
      this.startModeResult(result, '已按极坐标 r(θ) 求导。');
    }

    runImplicit() {
      const result = deriveImplicit(this.elements.implicitFInput.value);
      this.startModeResult(result, '已对等式两边关于 x 求导，并解出 dy/dx。');
    }

    renderModeResult() {
      const result = this.result;
      if (!result) return;

      let cards = [];
      if (result.mode === 'parametric') {
        cards = [
          { label: 'x(t) =', html: formatHtml(result.xAst), text: result.xText },
          { label: 'y(t) =', html: formatHtml(result.yAst), text: result.yText },
          { label: 'dx/dt =', html: formatHtml(result.dx), text: result.dxText },
          { label: 'dy/dt =', html: formatHtml(result.dy), text: result.dyText },
          { label: 'dy/dx =', html: formatHtml(result.derivative), text: result.derivativeText },
        ];
      } else if (result.mode === 'polar') {
        cards = [
          { label: 'r(θ) =', html: formatHtml(result.rAst), text: result.rText },
          { label: "r'(θ) =", html: formatHtml(result.rPrime), text: result.rPrimeText },
          { label: 'dy/dx =', html: formatHtml(result.derivative), text: result.derivativeText },
        ];
      } else if (result.mode === 'implicit') {
        cards = [
          { label: 'F(x,y) =', html: formatHtml(result.fAst), text: result.fText },
          {
            label: '两边对 x 求导',
            html: `${formatHtml(result.step)} = 0`,
            text: `${result.stepText} = 0`,
          },
          { label: 'dy/dx =', html: formatHtml(result.derivative), text: result.derivativeText },
        ];
      }

      const grid = this.elements.modeResultGrid;
      grid.innerHTML = '';
      cards.forEach((cardData) => {
        const card = document.createElement('article');
        card.className = 'derivative-result-card';
        const labelEl = document.createElement('div');
        labelEl.className = 'derivative-result-label';
        labelEl.textContent = cardData.label;
        const valueEl = document.createElement('div');
        valueEl.className = 'derivative-expression' + (cardData.label === 'dy/dx =' ? ' is-derivative' : '');
        valueEl.innerHTML = cardData.html;
        card.appendChild(labelEl);
        card.appendChild(valueEl);
        grid.appendChild(card);
      });
      if (window.SpecialFunctions) {
        window.SpecialFunctions.attachText(grid, cards.map((item) => item.text).join(' '));
      }
    }

    updateTangent(quiet) {
      if (!this.result || this.mode !== 'normal') return;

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

        /* 自动缩放：勾选「自动缩放到切点」时，保证切点在画布内。
           不勾选时保留当前视图（默认或用户手动调整过的）。 */
        const Plot = HA.Analysis.DerivativePlot;
        if (this.elements.autoFit && this.elements.autoFit.checked) {
          const y = Math.abs(tangentResult.y0);
          const target = Math.max(Plot.DEFAULT_SPAN, Math.min(Plot.MAX_SPAN, y * 2.4));
          this.view.cx = 0;
          this.view.cy = 0;
          this.view.span = target;
          this.view.manual = false;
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
      this.paramRows = [];
      if (this.elements.paramRows) {
        this.elements.paramRows.innerHTML = '<p class="param-empty">这个函数没有参数；试试 <code>a*x^2 + b*x + k 或 α*x^2</code></p>';
      }
      this.result = null;
      this.elements.empty.hidden = false;
      this.elements.content.hidden = true;
      this.elements.plotPanel.hidden = true;
      this.elements.modeResultGrid.hidden = true;
      this.elements.modeResultGrid.innerHTML = '';
      this.elements.resultGrid.hidden = false;
      this.elements.tangentSection.hidden = false;
      this.elements.resultNote.hidden = false;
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
      const inputs = this.activeInputs();
      inputs.forEach((input) => { if (input) input.value = ''; });
      this.clearError();
      this.hideResults();
      if (inputs[0]) inputs[0].focus();
    }

    applyExample() {
      const inputs = this.activeInputs();
      const examples = this.activeExamples();
      inputs.forEach((input, index) => {
        if (input) input.value = examples[index] || '';
      });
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
