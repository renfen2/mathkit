/* =========================================================
   ui-eigen.js —— 特征值 / 特征向量 / 对角化面板
   ---------------------------------------------------------
   计算交给 PythonAnywhere 上的 SymPy（server.py 的 eigen 接口），
   这里只负责读取 A、发请求和渲染结果。
   ========================================================= */
(function (root) {
  'use strict';

  const API = root.MATRIX_API_BASE || 'https://renfen123.pythonanywhere.com';
  let dep = null;
  let busy = false;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function expr(s) {
    if (root.Format && root.Format.exprHtml) return root.Format.exprHtml(String(s));
    return esc(s);
  }

  function wrapExpr(html) {
    return root.ExprViewer ? root.ExprViewer.wrapHtml(html) : html;
  }

  function matrixHtml(rows) {
    if (!Array.isArray(rows) || !rows.length) return '';
    const cols = rows[0].length;
    let html = `<div class="eigen-matrix" style="grid-template-columns:repeat(${cols},minmax(48px,var(--eigen-cell-max,300px)))">`;
    rows.forEach((row) => {
      row.forEach((v) => {
        html += `<div class="eigen-cell">${wrapExpr(expr(v))}</div>`;
      });
    });
    return html + '</div>';
  }

  function placeholder() {
    const body = document.getElementById('eigenBody');
    if (body) body.innerHTML = '<div class="placeholder">输入方阵 A，点击「计算特征值与对角化」查看特征方程、特征值、特征向量和 P⁻¹AP = D</div>';
  }

  function clear() {
    placeholder();
  }

  function showPanelError(message) {
    const body = document.getElementById('eigenBody');
    if (body) body.innerHTML = '<div class="error">' + esc(message) + '</div>';
  }

  function setBusy(value) {
    busy = value;
    document.querySelectorAll('[data-eigen]').forEach((btn) => { btn.disabled = value; });
  }


  function renderTrace(data) {
    const body = document.getElementById('eigenBody');
    if (!body) return;
    body.innerHTML = `<div class="eigen-trace-result">${wrapExpr(`迹 tr(A) = <b>${expr(data.scalar)}</b>`)}</div>`;
    if (root.ExprViewer) root.ExprViewer.scan(body);
    if (root.SpecialFunctions) root.SpecialFunctions.attachText(body, body.textContent);
  }

  function renderAll(data) {
    const body = document.getElementById('eigenBody');
    if (!body) return;
    const v = esc(data.charVar || 'λ');
    const complexNote = data.complex ? '<span class="eigen-note">特征值含复数，对角化在复数域上考虑</span>' : '';

    let html = '';
    html += '<div class="eigen-section">';
    html += '<div class="eigen-section-title">特征方程</div>';
    html += `<div class="eigen-equation">${wrapExpr(`|${v}E − A| = <b>${expr(data.charPoly)}</b> = 0`)}</div>`;
    html += `<div class="eigen-sub">${wrapExpr(`迹 tr(A) = <b>${expr(data.trace)}</b>`)}</div>`;
    html += '</div>';

    html += '<div class="eigen-section">';
    html += '<div class="eigen-section-title">特征值与特征向量</div>';
    const list = Array.isArray(data.eigenvalues) ? data.eigenvalues : [];
    if (!list.length) {
      html += '<div class="eigen-note">没有可显示的特征值。</div>';
    }
    list.forEach((item, index) => {
      const vectors = Array.isArray(item.vectors) ? item.vectors : [];
      html += '<div class="eigen-eig">';
      html += `<div class="eigen-eig-head"><span class="eigen-eig-name">${wrapExpr(`${v}<sub>${index + 1}</sub> = ${expr(item.value)}`)}</span>`;
      html += `<span class="eigen-muted">代数重数 ${esc(item.algebraic)}，几何重数 ${esc(item.geometric)}</span></div>`;
      if (vectors.length) {
        vectors.forEach((vec, j) => {
          const rows = vec.map((x) => [x]);
          html += `<div class="eigen-vector-row"><span class="eigen-vector-label">ξ<sub>${j + 1}</sub> =</span>${matrixHtml(rows)}</div>`;
        });
        const general = vectors.map((_, j) => `k<sub>${j + 1}</sub>ξ<sub>${j + 1}</sub>`).join(' + ');
        html += `<div class="eigen-general">特征向量通解：${general}</div>`;
      }
      html += '</div>';
    });
    html += '</div>';

    html += '<div class="eigen-section">';
    html += '<div class="eigen-section-title">对角化</div>';
    if (data.diagonalizable) {
      const domain = data.complex ? '（复数域）' : '';
      html += `<div class="eigen-ok">A 可对角化${domain}：P⁻¹AP = D</div>`;
      html += complexNote;
      if (data.P && data.D) {
        html += '<div class="eigen-matrix-row">';
        html += `<div class="eigen-matrix-item"><div class="eigen-matrix-caption">P <span>（列是特征向量）</span></div>${matrixHtml(data.P)}</div>`;
        html += `<div class="eigen-matrix-item"><div class="eigen-matrix-caption">D <span>（对角矩阵）</span></div>${matrixHtml(data.D)}</div>`;
        if (data.Pinv) {
          html += `<div class="eigen-matrix-item"><div class="eigen-matrix-caption">P⁻¹</div>${matrixHtml(data.Pinv)}</div>`;
        }
        html += '</div>';
        html += '<div class="eigen-note">验算：P⁻¹AP = D；P 的每一列是对应特征值的特征向量。</div>';
      }
    } else {
      html += '<div class="eigen-bad">A 不可对角化</div>';
      html += '<div class="eigen-note">存在代数重数大于几何重数的特征值，线性无关的特征向量不足以构成可逆矩阵 P。</div>';
    }
    html += '</div>';

    body.innerHTML = html;
    if (root.ExprViewer) root.ExprViewer.scan(body);
    if (root.SpecialFunctions) root.SpecialFunctions.attachText(body, body.textContent);
  }

  async function run(mode) {
    if (!dep || busy) return;
    const slot = dep.state && dep.state.slots && dep.state.slots.A;
    if (!slot) return;

    if (slot.rows !== slot.cols) {
      const message = '特征值、特征向量与对角化只对方阵有意义，请先把 A 设为方阵。';
      dep.showError(message);
      showPanelError(message);
      return;
    }

    const body = document.getElementById('eigenBody');
    if (body) body.innerHTML = `<div class="placeholder">${mode === 'trace' ? '正在计算迹…' : '正在用符号引擎计算特征值与对角化…'}</div>`;
    dep.showError('');
    setBusy(true);
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 60000);
      const payload = {
        tool: 'matrix',
        operation: mode === 'trace' ? 'traceA' : 'eigen',
        A: slot.cells.map((row) => row.map((v) => {
          const t = String(v == null ? '' : v).trim();
          return t === '' ? '0' : t;
        })),
        transformA: slot.transform || null,
      };
      const response = await fetch(API + '/api/compute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timer);
      const data = await response.json();
      if (!data || !data.ok) throw new Error((data && data.error) || '特征值计算失败');
      if (mode === 'trace') renderTrace(data);
      else renderAll(data);
    } catch (error) {
      const message = '特征值计算失败：' + (error && error.message ? error.message : '网络错误');
      dep.showError(message);
      showPanelError(message);
    } finally {
      setBusy(false);
    }
  }

  function init(deps) {
    dep = deps;
  }

  root.EigenUI = {
    init,
    run,
    clear,
  };
})(window);
