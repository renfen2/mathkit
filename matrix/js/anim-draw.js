/* =========================================================
   anim-draw.js —— SVG 箭头 / 行列高亮辅助
   ========================================================= */
(function () {
  'use strict';

  const K = window.AnimKit;

  function drawRankArrow(dom, from, to, label, both) {
    const stageRect = K.$('#animStage').getBoundingClientRect();
    const a = K.cellOf(dom.host, from, 0).getBoundingClientRect();
    const b = K.cellOf(dom.host, to, 0).getBoundingClientRect();
    const x0 = a.left - stageRect.left - 12;
    const y0 = a.top - stageRect.top + a.height / 2;
    const y1 = b.top - stageRect.top + b.height / 2;
    const bulge = 42 + Math.abs(y1 - y0) * 0.18;
    const d = `M ${x0} ${y0} C ${x0 - bulge} ${y0}, ${x0 - bulge} ${y1}, ${x0} ${y1}`;

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute('class', 'anim-rank-arrow');
    path.setAttribute('marker-end', 'url(#rankAh)');
    if (both) path.setAttribute('marker-start', 'url(#rankAh)');
    dom.svg.appendChild(path);

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', x0 - bulge + 2);
    text.setAttribute('y', (y0 + y1) / 2 + 4);
    text.setAttribute('text-anchor', 'end');
    text.setAttribute('class', 'anim-rank-label');
    text.textContent = label;
    dom.svg.appendChild(text);

    const len = path.getTotalLength();
    path.style.strokeDasharray = len;
    path.style.strokeDashoffset = len;
    path.style.transition = `stroke-dashoffset ${K.S.instant ? 0 : 420 / K.S.speed}ms ease-out`;
    requestAnimationFrame(() => { path.style.strokeDashoffset = '0'; });
  }


  /** 列的弧形箭头（画在矩阵上方） */
  function drawColArrow(dom, from, to, label, both) {
    const stageRect = K.$('#animStage').getBoundingClientRect();
    const a = K.cellOf(dom.host, 0, from).getBoundingClientRect();
    const b = K.cellOf(dom.host, 0, to).getBoundingClientRect();
    const y0 = a.top - stageRect.top - 14;
    const x0 = a.left - stageRect.left + a.width / 2;
    const x1 = b.left - stageRect.left + b.width / 2;
    const bulge = 40 + Math.abs(x1 - x0) * 0.2;
    const d = `M ${x0} ${y0} C ${x0} ${y0 - bulge}, ${x1} ${y0 - bulge}, ${x1} ${y0}`;

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute('class', 'anim-rank-arrow');
    path.setAttribute('marker-end', 'url(#rankAh)');
    if (both) path.setAttribute('marker-start', 'url(#rankAh)');
    dom.svg.appendChild(path);

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', (x0 + x1) / 2);
    text.setAttribute('y', Math.max(18, y0 - bulge - 4));
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('class', 'anim-rank-label');
    text.textContent = label;
    dom.svg.appendChild(text);

    const len = path.getTotalLength();
    path.style.strokeDasharray = len;
    path.style.strokeDashoffset = len;
    path.style.transition = `stroke-dashoffset ${K.S.instant ? 0 : 420 / K.S.speed}ms ease-out`;
    requestAnimationFrame(() => { path.style.strokeDashoffset = '0'; });
  }

  function markCol(host, j, cls) {
    host.querySelectorAll(`.anim-cell[data-j="${j}"]`).forEach(c => c.classList.add(cls));
  }
  function clearAllMarks(host) {
    host.querySelectorAll('.anim-cell').forEach(c => c.classList.remove('hl', 'hl2', 'src', 'filled'));
  }


  K.drawRankArrow = drawRankArrow;
  K.drawColArrow = drawColArrow;
  K.markCol = markCol;
  K.clearAllMarks = clearAllMarks;
})();
