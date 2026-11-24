/**
 * 矩阵变换动画：在结果面板内按步骤播放消元过程。
 * 只接收已完成的计算结果，不参与求解。
 */
(function (HA) {
  'use strict';

  const UI = HA.UI = HA.UI || {};
  const { byId } = UI.dom;
  const { matrixHtml } = HA.Render;

  const STEP_MS = 1100;
  const REDUCED_MOTION = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  class AnimationPlayer {
    constructor() {
      this.elements = {
        section: byId('animation-section'),
        progress: byId('animation-progress'),
        toggle: byId('animation-toggle'),
        restart: byId('animation-restart'),
        stepIndex: byId('animation-step-index'),
        stepTitle: byId('animation-step-title'),
        matrix: byId('animation-matrix'),
        explanation: byId('animation-explanation'),
        bar: byId('animation-progress-bar'),
      };

      this.steps = [];
      this.index = 0;
      this.timer = null;
      this.playing = false;
      this.finished = false;
      this.variableCount = 0;

      this.elements.toggle.addEventListener('click', () => this.toggle());
      this.elements.restart.addEventListener('click', () => this.restart());
    }

    start(result) {
      this.stop();
      this.steps = result.steps;
      this.variableCount = result.variableCount;
      this.index = 0;
      this.finished = false;

      if (this.steps.length === 0) {
        this.hide();
        return;
      }

      this.elements.section.hidden = false;
      this.elements.progress.textContent = `1 / ${this.steps.length}`;
      this.elements.bar.style.width = '0%';

      if (REDUCED_MOTION) {
        this.index = this.steps.length - 1;
        this.renderStep(this.index);
        this.finished = true;
        this.updateControls();
        return;
      }

      this.play();
    }

    hide() {
      this.stop();
      this.elements.section.hidden = true;
      this.elements.matrix.innerHTML = '';
      this.elements.explanation.textContent = '';
      this.elements.bar.style.width = '0%';
    }

    stop() {
      if (this.timer !== null) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      this.playing = false;
    }

    updateControls() {
      if (this.playing) {
        this.elements.toggle.textContent = '暂停';
        return;
      }
      this.elements.toggle.textContent = this.finished ? '重播' : '继续';
    }

    renderStep(index) {
      const step = this.steps[index];
      if (!step) return;

      this.elements.matrix.innerHTML = matrixHtml(step.after, {
        augmentedAt: this.variableCount,
      });

      const table = this.elements.matrix.querySelector('.matrix-table');
      const rows = table ? Array.from(table.querySelectorAll('tbody tr')) : [];
      const operation = step.operation;

      if (operation.type === 'pivot') {
        const row = rows[operation.row];
        if (row) {
          row.classList.add('anim-row-pivot');
          const cell = row.children[operation.col];
          if (cell) cell.classList.add('anim-cell-pivot');
        }
      } else if (operation.type === 'swap') {
        rows[operation.r1]?.classList.add('anim-row-target');
        rows[operation.r2]?.classList.add('anim-row-source');
      } else if (operation.type === 'scale') {
        rows[operation.row]?.classList.add('anim-row-target');
      } else if (operation.type === 'addRows') {
        rows[operation.target]?.classList.add('anim-row-target');
        rows[operation.source]?.classList.add('anim-row-source');
      }

      this.elements.progress.textContent = `${index + 1} / ${this.steps.length}`;
      this.elements.stepIndex.textContent = `第 ${index + 1} 步 / 共 ${this.steps.length} 步`;
      this.elements.stepTitle.textContent = step.title;
      this.elements.explanation.textContent = step.explanation;
      this.elements.bar.style.width =
        `${((index + 1) / this.steps.length) * 100}%`;
    }

    schedule() {
      if (this.timer !== null) clearTimeout(this.timer);

      this.timer = setTimeout(() => {
        this.timer = null;
        if (!this.playing) return;

        if (this.index < this.steps.length - 1) {
          this.index += 1;
          this.renderStep(this.index);
          this.schedule();
        } else {
          this.playing = false;
          this.finished = true;
          this.updateControls();
        }
      }, STEP_MS);
    }

    play() {
      if (this.steps.length === 0) return;

      if (this.finished) {
        this.index = 0;
        this.finished = false;
      }

      this.playing = true;
      this.updateControls();
      this.renderStep(this.index);
      this.schedule();
    }

    restart() {
      this.stop();
      this.index = 0;
      this.finished = false;
      if (this.steps.length === 0) return;

      if (REDUCED_MOTION) {
        this.index = this.steps.length - 1;
        this.renderStep(this.index);
        this.finished = true;
        this.updateControls();
        return;
      }

      this.play();
    }

    toggle() {
      if (this.steps.length === 0) return;

      if (this.playing) {
        this.stop();
        this.updateControls();
        return;
      }

      if (this.finished) this.restart();
      else this.play();
    }
  }

  UI.AnimationPlayer = AnimationPlayer;
})(window.HA = window.HA || {});
