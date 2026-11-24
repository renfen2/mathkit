/**
 * 静态步骤视图：默认展开，展示每次初等行变换前后的矩阵。
 */
(function (HA) {
  'use strict';

  const UI = HA.UI = HA.UI || {};
  const { byId } = UI.dom;
  const { matrixHtml, escapeHtml } = HA.Render;

  class StepsView {
    constructor() {
      this.elements = {
        section: byId('steps-section'),
        list: byId('step-list'),
        count: byId('step-count'),
        toggle: byId('toggle-steps'),
      };

      this.elements.toggle.addEventListener('click', () => this.toggleAll());
    }

    render(steps, variableCount) {
      this.elements.section.hidden = false;

      if (steps.length === 0) {
        this.elements.count.textContent = '0 步';
        this.elements.toggle.hidden = true;
        this.elements.list.innerHTML =
          '<li class="step-empty">矩阵已经是行最简形，没有需要执行的行变换。</li>';
        return;
      }

      this.elements.count.textContent = `${steps.length} 步`;
      this.elements.toggle.hidden = false;
      this.elements.toggle.textContent = '全部收起';

      this.elements.list.innerHTML = steps.map((step, index) => {
        const augmentedAt = variableCount;
        const before = matrixHtml(step.before, { augmentedAt });
        const after = matrixHtml(step.after, { augmentedAt });
        const isPivot = step.operation.type === 'pivot';

        const matrices = isPivot
          ? `<div class="step-matrices single">
               <div class="matrix-block">
                 <span class="matrix-label">当前矩阵</span>
                 ${after}
               </div>
             </div>`
          : `<div class="step-matrices">
               <div class="matrix-block">
                 <span class="matrix-label">变换前</span>
                 ${before}
               </div>
               <span class="step-arrow">→</span>
               <div class="matrix-block">
                 <span class="matrix-label">变换后</span>
                 ${after}
               </div>
             </div>`;

        return `
          <li class="step-card">
            <details open>
              <summary>
                <span class="step-index">${String(index + 1).padStart(2, '0')}</span>
                <span class="step-title">${escapeHtml(step.title)}</span>
              </summary>
              <p class="step-explanation">${escapeHtml(step.explanation)}</p>
              ${matrices}
            </details>
          </li>
        `;
      }).join('');
    }

    hide() {
      this.elements.section.hidden = true;
      this.elements.list.innerHTML = '';
      this.elements.toggle.hidden = true;
    }

    toggleAll() {
      const details = Array.from(this.elements.list.querySelectorAll('details'));
      if (details.length === 0) return;

      const shouldOpen = details.some((detail) => !detail.open);
      details.forEach((detail) => { detail.open = shouldOpen; });
      this.elements.toggle.textContent = shouldOpen ? '全部收起' : '全部展开';
    }
  }

  UI.StepsView = StepsView;
})(window.HA = window.HA || {});
