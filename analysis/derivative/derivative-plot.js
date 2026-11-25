/**
 * 函数图像：可平移 / 可缩放的 1:1 视口。
 *
 * 视口由 { cx, cy, span } 描述：中心点 + 横轴跨度（y 跨度自动等于横轴跨度，保持 1:1）。
 * 默认视口：中心 (0,0)，跨度 20（即 x、y 都在 [-10, 10]）。
 * 超出视口的部分由 SVG clipPath 裁切，不压缩坐标轴。
 */
(function (HA) {
  'use strict';

  const { evaluate, formatDisplay } = HA.Analysis.Derivative;

  const WIDTH = 640;
  const HEIGHT = 640;
  const MARGIN = Object.freeze({ left: 55, right: 25, top: 25, bottom: 55 });
  const PLOT_WIDTH = WIDTH - MARGIN.left - MARGIN.right;
  const PLOT_HEIGHT = HEIGHT - MARGIN.top - MARGIN.bottom;

  const DEFAULT_SPAN = 20;
  const MIN_SPAN = 0.05;
  const MAX_SPAN = 200000;

  const SAMPLES = 700;

  function clampSpan(span) {
    if (!Number.isFinite(span) || span <= 0) return DEFAULT_SPAN;
    return Math.min(MAX_SPAN, Math.max(MIN_SPAN, span));
  }

  function defaultView() {
    return { cx: 0, cy: 0, span: DEFAULT_SPAN };
  }

  function niceStep(range, target = 4) {
    if (!(range > 0)) return 1;
    const rough = range / target;
    const power = Math.pow(10, Math.floor(Math.log10(rough)));
    const fraction = rough / power;

    let step = 10;
    if (fraction <= 1) step = 1;
    else if (fraction <= 2) step = 2;
    else if (fraction <= 5) step = 5;

    return step * power;
  }

  function tickValues(min, max, step) {
    const values = [];
    const start = Math.ceil(min / step) * step;

    for (let value = start; value <= max + step * 0.001; value += step) {
      values.push(Number(value.toPrecision(12)));
      if (values.length > 40) break;
    }

    return values;
  }

  function tickLabel(value) {
    return formatDisplay(value);
  }

  function render(svg, ast, tangent, viewInput) {
    const view = viewInput || defaultView();
    const span = clampSpan(view.span);
    const cx = Number.isFinite(view.cx) ? view.cx : 0;
    const cy = Number.isFinite(view.cy) ? view.cy : 0;

    const xMin = cx - span / 2;
    const xMax = cx + span / 2;
    const yMin = cy - span / 2;
    const yMax = cy + span / 2;

    const scale = PLOT_WIDTH / span;

    const samples = [];
    const validXs = [];

    for (let index = 0; index <= SAMPLES; index += 1) {
      const x = xMin + (xMax - xMin) * (index / SAMPLES);
      try {
        const y = evaluate(ast, x);
        if (Number.isFinite(y)) {
          samples.push({ x, y });
          validXs.push(x);
        } else {
          samples.push({ x, y: null });
        }
      } catch (error) {
        samples.push({ x, y: null });
      }
    }

    if (validXs.length === 0) {
      svg.innerHTML = `
        <text x="${WIDTH / 2}" y="${HEIGHT / 2}" text-anchor="middle"
          fill="currentColor" font-size="13">
          当前视口内无法绘制函数，试试重置视图。
        </text>`;
      return false;
    }

    const mapX = (x) => MARGIN.left + ((x - xMin) / span) * PLOT_WIDTH;
    const mapY = (y) => MARGIN.top + ((yMax - y) / span) * PLOT_HEIGHT;

    const xStep = niceStep(span);
    const yStep = niceStep(span);
    const xTicks = tickValues(xMin, xMax, xStep);
    const yTicks = tickValues(yMin, yMax, yStep);
    const hasXAxis = xMin < 0 && xMax > 0;
    const hasYAxis = yMin < 0 && yMax > 0;

    let grid = '';
    xTicks.forEach((value) => {
      const x = mapX(value);
      if (x < MARGIN.left - 0.5 || x > MARGIN.left + PLOT_WIDTH + 0.5) return;
      grid += `<line class="plot-grid-line" x1="${x}" y1="${MARGIN.top}" x2="${x}" y2="${MARGIN.top + PLOT_HEIGHT}"></line>`;
      grid += `<text class="plot-tick" x="${x}" y="${MARGIN.top + PLOT_HEIGHT + 17}" text-anchor="middle">${tickLabel(value)}</text>`;
    });
    yTicks.forEach((value) => {
      const y = mapY(value);
      if (y < MARGIN.top - 0.5 || y > MARGIN.top + PLOT_HEIGHT + 0.5) return;
      grid += `<line class="plot-grid-line" x1="${MARGIN.left}" y1="${y}" x2="${MARGIN.left + PLOT_WIDTH}" y2="${y}"></line>`;
      grid += `<text class="plot-tick" x="${MARGIN.left - 7}" y="${y + 3.5}" text-anchor="end">${tickLabel(value)}</text>`;
    });

    let axes = '';
    if (hasXAxis) {
      const xAxis = mapX(0);
      axes += `<line class="plot-axis" x1="${xAxis}" y1="${MARGIN.top}" x2="${xAxis}" y2="${MARGIN.top + PLOT_HEIGHT}"></line>`;
    }
    if (hasYAxis) {
      const yAxis = mapY(0);
      axes += `<line class="plot-axis" x1="${MARGIN.left}" y1="${yAxis}" x2="${MARGIN.left + PLOT_WIDTH}" y2="${yAxis}"></line>`;
    }

    let curve = '';
    let started = false;
    samples.forEach((point) => {
      if (point.y === null) {
        started = false;
        return;
      }
      const px = mapX(point.x);
      const py = Math.max(
        MARGIN.top - PLOT_HEIGHT * 4,
        Math.min(MARGIN.top + PLOT_HEIGHT * 5, mapY(point.y)),
      );
      curve += `${started ? 'L' : 'M'}${px.toFixed(2)},${py.toFixed(2)} `;
      started = true;
    });

    let tangentMarkup = '';
    if (tangent && Number.isFinite(tangent.y0)) {
      const x0 = tangent.x0;
      const tangentStartY = tangent.y0 + tangent.slope * (xMin - x0);
      const tangentEndY = tangent.y0 + tangent.slope * (xMax - x0);
      const pointX = mapX(x0);
      const pointY = mapY(tangent.y0);
      const pointInside = pointY >= MARGIN.top && pointY <= MARGIN.top + PLOT_HEIGHT
        && pointX >= MARGIN.left && pointX <= MARGIN.left + PLOT_WIDTH;

      const pointLabel = `(${formatDisplay(x0)}, ${formatDisplay(tangent.y0)})`;
      const labelX = Math.min(MARGIN.left + PLOT_WIDTH - 8, pointX + 9);
      const labelY = Math.max(MARGIN.top + 12, pointY - 9);

      tangentMarkup = `
        <line class="plot-tangent"
          x1="${mapX(xMin)}" y1="${mapY(tangentStartY)}"
          x2="${mapX(xMax)}" y2="${mapY(tangentEndY)}"></line>
        ${pointInside
          ? `<circle class="plot-point" cx="${pointX}" cy="${pointY}" r="4.5"></circle>
        <text class="plot-point-label" x="${labelX}" y="${labelY}">${pointLabel}</text>`
          : `<text class="plot-tangent-hint" x="${MARGIN.left + 8}" y="${MARGIN.top + 16}">切点 y = ${formatDisplay(tangent.y0)} 在视口外，可拖动画布或点「重置视图」</text>`}`;
    }

    svg.innerHTML = `
      <defs>
        <clipPath id="plot-area-clip">
          <rect x="${MARGIN.left}" y="${MARGIN.top}" width="${PLOT_WIDTH}" height="${PLOT_HEIGHT}"></rect>
        </clipPath>
      </defs>
      <g>${grid}</g>
      <g>${axes}</g>
      <g clip-path="url(#plot-area-clip)">
        <path class="plot-curve" d="${curve.trim()}"></path>
        ${tangentMarkup}
      </g>
      <text class="plot-axis-label" x="${WIDTH - 12}" y="${MARGIN.top + PLOT_HEIGHT + 34}">x</text>
      <text class="plot-axis-label" x="${hasXAxis ? mapX(0) + 8 : MARGIN.left - 26}" y="${MARGIN.top + 14}">y</text>`;

    return true;
  }

  HA.Analysis.DerivativePlot = Object.freeze({
    render,
    defaultView,
    clampSpan,
    MARGIN,
    WIDTH,
    HEIGHT,
    PLOT_WIDTH,
    PLOT_HEIGHT,
    DEFAULT_SPAN,
    MIN_SPAN,
    MAX_SPAN,
  });
})(window.HA = window.HA || {});
