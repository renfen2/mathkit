/**
 * 系数表格组件：负责维度、单元格、示例数据与键盘导航。
 * 只维护“输入了什么”，不负责求解、结果或错误文案。
 */
(function (HA) {
  'use strict';

  const UI = HA.UI = HA.UI || {};
  const { byId } = UI.dom;
  const { escapeHtml } = HA.Render;

  const DEFAULT_ROWS = 3;
  const DEFAULT_COLUMNS = 3;

  function emptyValues(rows, columns) {
    return Array.from({ length: rows }, () =>
      Array.from({ length: columns + 1 }, () => ''));
  }

  class CoefficientGrid {
    constructor({ onChange, onSolve } = {}) {
      this.onChange = typeof onChange === 'function' ? onChange : () => {};
      this.onSolve = typeof onSolve === 'function' ? onSolve : () => {};

      this.elements = {
        table: byId('coefficient-table'),
        head: byId('coefficient-head'),
        body: byId('coefficient-body'),
        addVariable: byId('add-variable'),
        removeVariable: byId('remove-variable'),
        addEquation: byId('add-equation'),
        removeEquation: byId('remove-equation'),
        variableCount: byId('variable-count'),
        equationCount: byId('equation-count'),
        summary: byId('grid-summary'),
      };

      this.state = {
        rows: DEFAULT_ROWS,
        columns: DEFAULT_COLUMNS,
        values: emptyValues(DEFAULT_ROWS, DEFAULT_COLUMNS),
      };

      this.render();
      this.bind();
    }

    render() {
      const headers = ['<th class="corner" scope="col">方程</th>'];
      for (let column = 0; column < this.state.columns; column += 1) {
        headers.push(`<th scope="col">x${column + 1}</th>`);
      }
      headers.push('<th class="rhs-head" scope="col">常数项</th>');
      this.elements.head.innerHTML = `<tr>${headers.join('')}</tr>`;

      this.elements.body.innerHTML = this.state.values.map((row, rowIndex) => {
        const cells = row.map((value, columnIndex) => {
          const isRhs = columnIndex === this.state.columns;
          const label = isRhs
            ? `第 ${rowIndex + 1} 个方程等号右侧的常数项`
            : `第 ${rowIndex + 1} 个方程中 x${columnIndex + 1} 的系数`;

          return `<td class="${isRhs ? 'rhs-cell' : ''}">`
            + '<input class="coeff-input" type="text"'
            + ' autocomplete="off" spellcheck="false" enterkeyhint="next"'
            + ` data-row="${rowIndex}" data-col="${columnIndex}"`
            + ` value="${escapeHtml(value)}" placeholder="0"`
            + ` aria-label="${escapeHtml(label)}">`
            + '</td>';
        }).join('');

        return `<tr><th class="row-label" scope="row">${rowIndex + 1}</th>${cells}</tr>`;
      }).join('');

      const variableRange = this.state.columns === 1
        ? 'x1'
        : `x1–x${this.state.columns}`;
      this.elements.summary.textContent = `未知量个数：${this.state.columns}`
        + `（${variableRange}），方程个数：${this.state.rows}。`;

      this.elements.variableCount.textContent = this.state.columns;
      this.elements.equationCount.textContent = this.state.rows;
      this.elements.removeVariable.disabled = this.state.columns <= 1;
      this.elements.removeEquation.disabled = this.state.rows <= 1;
    }

    bind() {
      this.elements.addVariable.addEventListener('click', () => this.changeColumns(1));
      this.elements.removeVariable.addEventListener('click', () => this.changeColumns(-1));
      this.elements.addEquation.addEventListener('click', () => this.changeRows(1));
      this.elements.removeEquation.addEventListener('click', () => this.changeRows(-1));

      this.elements.body.addEventListener('input', (event) => {
        const input = event.target.closest('.coeff-input');
        if (!input) return;

        const row = Number(input.dataset.row);
        const column = Number(input.dataset.col);
        if (this.state.values[row]) {
          this.state.values[row][column] = input.value;
        }

        this.clearInvalid();
        this.onChange();
      });

      this.elements.body.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' || event.isComposing) return;

        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          this.onSolve();
          return;
        }

        const input = event.target.closest('.coeff-input');
        if (!input) return;

        event.preventDefault();
        const inputs = Array.from(
          this.elements.body.querySelectorAll('.coeff-input'),
        );
        const index = inputs.indexOf(input);
        if (index === -1) return;

        const next = inputs[(index + 1) % inputs.length];
        if (next) {
          next.focus();
          next.select();
        }
      });
    }

    syncFromDom() {
      this.elements.body.querySelectorAll('.coeff-input').forEach((input) => {
        const row = Number(input.dataset.row);
        const column = Number(input.dataset.col);
        if (this.state.values[row] && column < this.state.values[row].length) {
          this.state.values[row][column] = input.value;
        }
      });
    }

    changeColumns(delta) {
      const next = this.state.columns + delta;
      if (next < 1) return;

      this.syncFromDom();
      const oldColumns = this.state.columns;
      this.state.values = this.state.values.map((row) => {
        const coefficients = row.slice(0, oldColumns);
        if (delta > 0) coefficients.push('');
        else coefficients.pop();
        return [...coefficients, row[oldColumns]];
      });
      this.state.columns = next;

      this.render();
      this.onChange();
      if (delta > 0) this.focusCell(0, oldColumns);
    }

    changeRows(delta) {
      const next = this.state.rows + delta;
      if (next < 1) return;

      this.syncFromDom();
      if (delta > 0) {
        this.state.values.push(
          Array.from({ length: this.state.columns + 1 }, () => ''),
        );
      } else {
        this.state.values.pop();
      }
      this.state.rows = next;

      this.render();
      this.onChange();
      if (delta > 0) this.focusCell(this.state.rows - 1, 0);
    }

    setExample(example) {
      this.state.rows = example.rows.length;
      this.state.columns = example.variables;
      this.state.values = example.rows.map((row) => row.slice());
      this.render();
    }

    reset() {
      this.state.rows = DEFAULT_ROWS;
      this.state.columns = DEFAULT_COLUMNS;
      this.state.values = emptyValues(DEFAULT_ROWS, DEFAULT_COLUMNS);
      this.render();
    }

    getValues() {
      this.syncFromDom();
      return this.state.values.map((row) => row.slice());
    }

    getColumnCount() {
      return this.state.columns;
    }

    focusCell(row, column) {
      const input = this.elements.body.querySelector(
        `.coeff-input[data-row="${row}"][data-col="${column}"]`,
      );
      if (input) {
        input.focus();
        input.select();
      }
    }

    focusFirst() {
      this.focusCell(0, 0);
    }

    markInvalid(row, column) {
      this.clearInvalid();
      const input = this.elements.body.querySelector(
        `.coeff-input[data-row="${row}"][data-col="${column}"]`,
      );
      if (!input) return;
      input.setAttribute('aria-invalid', 'true');
      input.focus();
    }

    clearInvalid() {
      this.elements.body.querySelectorAll('[aria-invalid="true"]').forEach((input) => {
        input.removeAttribute('aria-invalid');
      });
    }
  }

  UI.CoefficientGrid = CoefficientGrid;
})(window.HA = window.HA || {});
