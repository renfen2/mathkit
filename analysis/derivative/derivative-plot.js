/**
 * 函数图像：固定 1:1 坐标系、裁切视口与滑块跟随。
 *
 * 绘图区为正方形，x/y 单位长度相同。
 * x 视口默认 [-10, 10]；y 视口按绘图区宽高比计算，同样保持 1:1。
 * 超出视口的部分由 SVG clipPath 裁切，不压缩 Y 轴。
 */
(function (HA) {
  'use strict';

  const { evaluate, formatDisplay } = HA.Analysis.Derivative;

  const WIDTH = 640;
  const HEIGHT = 640;
  const MARGIN = Object.freeze({ left: 55, right: 25, top: 25, bottom: 55 });
  const PLOT_WIDTH = WIDTH - MARGIN.left - MARGIN.right;
  const PLOT_HEIGHT = HEIGHT - MARGIN.top - MARGIN.bottom;

  const X_MIN = -10;
  const X_MAX = 10;
  const X_SPAN = X_MAX - X_MIN;
  const SCALE = PLOT_WIDTH / X_SPAN;
  const Y_SPAN = PLOT_HEIGHT / SCALE;

  const SAMPLES = 700;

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

  function panRange(min, max, value, span, margin = 1.5) {
    if (!Number.isFinite(value)) return [min, max];
    if (value > max) return [value + margin - span, value + margin];
    if (value < min) return [value - margin, value - margin + span];
    return [min, max];
  }

  function render(svg, ast, tangent) {
    let xMin = X_MIN;
    let xMax = X_MAX;
    let yMin = -Y_SPAN / 2;
    let yMax = Y_SPAN / 2;

    /* 视口保持原点附近不动。
       旧逻辑会把 Y 视口平移到切点高度（例如 x^x 在 x=6 时 y≈61386），
       整张图只剩两条竖线，看起来像切线画错。 */
    const pointVisible = tangent && Number.isFinite(tangent.y0)
      && tangent.y0 > yMin && tangent.y0 < yMax;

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
          当前视口内无法绘制函数。
        </text>`;
      return false;
    }

    const mapX = (x) => MARGIN.left + ((x - xMin) / (xMax - xMin)) * PLOT_WIDTH;
    const mapY = (y) => MARGIN.top + ((yMax - y) / (yMax - yMin)) * PLOT_HEIGHT;

    const xStep = niceStep(xMax - xMin);
    const yStep = niceStep(yMax - yMin);
    const xTicks = tickValues(xMin, xMax, xStep);
    const yTicks = tickValues(yMin, yMax, yStep);
    const hasXAxis = xMin < 0 && xMax > 0;
    const hasYAxis = yMin < 0 && yMax > 0;

    let grid = '';
    xTicks.forEach((value) => {
      const x = mapX(value);
      grid += `<line class="plot-grid-line" x1="${x}" y1="${MARGIN.top}" x2="${x}" y2="${MARGIN.top + PLOT_HEIGHT}"></line>`;
      grid += `<text class="plot-tick" x="${x}" y="${MARGIN.top + PLOT_HEIGHT + 17}" text-anchor="middle">${tickLabel(value)}</text>`;
    });
    yTicks.forEach((value) => {
      const y = mapY(value);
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
      // 限制极端值的路径坐标长度；真正裁切由 clipPath 完成。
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
      const pointLabel = `(${formatDisplay(x0)}, ${formatDisplay(tangent.y0)})`;
      const labelX = Math.min(MARGIN.left + PLOT_WIDTH - 8, pointX + 9);
      const labelY = Math.max(MARGIN.top + 12, pointY - 9);

      tangentMarkup = `
        <line class="plot-tangent"
          x1="${mapX(xMin)}" y1="${mapY(tangentStartY)}"
          x2="${mapX(xMax)}" y2="${mapY(tangentEndY)}"></line>
        ${pointVisible
          ? `<circle class="plot-point" cx="${pointX}" cy="${pointY}" r="4.5"></circle>
        <text class="plot-point-label" x="${labelX}" y="${labelY}">${pointLabel}</text>`
          : `<text class="plot-tangent-hint" x="${MARGIN.left + 8}" y="${MARGIN.top + 16}">切点 y = ${formatDisplay(tangent.y0)} 超出视口，切线仍然可拖动查看</text>`}`;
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
    WIDTH,
    HEIGHT,
    PLOT_WIDTH,
    PLOT_HEIGHT,
    X_SPAN,
    Y_SPAN,
  });
})(window.HA = window.HA || {});
