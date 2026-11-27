const CALC_API = window.CALC_API_BASE || "";
/* ==========================================================================
   数学分析 · 前端交互
   ========================================================================== */

(() => {
  "use strict";

  const app = document.getElementById("main");
  const toastEl = document.getElementById("toast");
  const aboutDialog = document.getElementById("about-dialog");

  const TOOLS = [
    {
      id: "limit",
      index: "01",
      name: "函数极限",
      eyebrow: "LIMIT",
      badge: "左右极限",
      description: "计算 x → a 或 x → ∞ 时的函数极限，判断间断类型，并附可拖动 ε 的 ε-δ 动态演示。",
      meta: "解析解 · ε-δ 演示",
      intro: "输入函数与极限点，得到双侧或单侧极限的解析结果；左右极限、数值趋势和 ε-δ 交互演示会一起给出。",
      icon: "limit",
    },
    {
      id: "sequence",
      index: "02",
      name: "数列极限",
      eyebrow: "SEQUENCE",
      badge: "通项 / 递推 / 极限式",
      description: "由通项公式、一阶递推或含 aₙ 的极限式计算 n → ∞ 的结果，并给出轨迹与收敛速度。",
      meta: "极限式 · 收敛速度 · ε-N",
      intro: "既可以输入 aₙ 的通项，也可以输入 aₙ₊₁ = f(aₙ) 与初值；还可以直接计算含 aₙ 的极限式，例如 lim n·aₙ²。",
      icon: "sequence",
    },
    {
      id: "integral",
      index: "03",
      name: "积分",
      eyebrow: "INTEGRAL",
      badge: "不定 / 定积分",
      description: "一个入口处理不定积分与定积分：原函数、面积、反常积分与收敛判断。",
      meta: "原函数 · 面积 · 收敛",
      intro: "输入被积函数，在不定积分与定积分之间切换。定积分优先给出解析值，并用矩形逼近展示面积如何被累积。",
      icon: "integral",
    },
    {
      id: "series",
      index: "04",
      name: "Σ 求和 / Π 连乘",
      eyebrow: "SERIES",
      badge: "有限 / 无限",
      description: "计算有限项或无限项的 Σ 求和与 Π 连乘，给出闭式结果、敛散性与逐项计算演示。",
      meta: "闭式 · 敛散性 · 逐项演示",
      intro: "同一套界面处理求和与连乘。上界填 oo 即按无限项计算；若没有闭式，会给出数值收敛判断。",
      icon: "series",
    },
  ];

  const state = {
    results: {},
    currentResult: null,
    forms: {
      limit: { expr: "sin(x)/x", point: "0", direction: "both" },
      sequence: {
        mode: "explicit",
        expr: "(1+1/n)^n",
        rhs: "(a+2/a)/2",
        initial: "1",
        definition: "recurrence",
        target: "n*a^2",
        targetExpr: "1/n",
        targetRhs: "sin(a)",
        targetInitial: "1",
      },
      integral: { mode: "indefinite", expr: "x*exp(x)", lower: "0", upper: "1" },
      series: { op: "sum", expr: "1/k^2", lower: "1", upper: "oo" },
    },
  };

  const DEMO_TABS = [
    { id: "limit", index: "01", name: "函数极限", note: "两侧逼近", kicker: "LIMIT / 01" },
    { id: "sequence", index: "02", name: "数列收敛", note: "逐项靠近", kicker: "SEQUENCE / 02" },
    { id: "area", index: "03", name: "积分面积", note: "区间累积", kicker: "INTEGRAL / 03" },
    { id: "series", index: "04", name: "级数逼近", note: "部分和", kicker: "SERIES / 04" },
  ];

  let pendingDemoScroll = false;

  function scrollToDemo() {
    const lab = document.getElementById("demo-lab");
    if (!lab) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    lab.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  function resultKey(tool, modeOverride = null) {
    if (tool.id === "sequence") return `sequence:${modeOverride || state.forms.sequence.mode}`;
    if (tool.id === "integral") return `integral:${modeOverride || state.forms.integral.mode}`;
    if (tool.id === "series") return `series:${modeOverride || state.forms.series.op}`;
    return tool.id;
  }

  const ICONS = {
    limit: `
      <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3.5 21.5c4.1 0 6.2-2.2 8.2-7.1 1.9-4.6 4.1-7.1 8.1-7.1"/>
        <path d="M18.5 5.4h5.8M18.5 22.6h5.8" opacity=".48"/>
        <path d="M17 3.8v20.4" stroke-dasharray="2.2 3.2" opacity=".7"/>
        <circle cx="17" cy="12.4" r="2.2" fill="currentColor" stroke="none"/>
        <path d="M10.3 18.9 8 21.2l2.3 2.3" opacity=".55"/>
      </svg>`,
    sequence: `
      <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 23.5h20" opacity=".4"/>
        <path d="M5 20.5h2.5M10.7 16.7h2.5M16.4 11.8h2.5M22.1 7.4h2.5" stroke-width="2.2"/>
        <path d="M6.2 20.5c3.2-1.1 5.6-4 7.4-7.2 1.4-2.4 3-4.1 5.2-4.9" stroke-dasharray="2.2 2.8" opacity=".6"/>
        <circle cx="22.3" cy="7.1" r="2" fill="currentColor" stroke="none"/>
      </svg>`,
    indefinite: `
      <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M17.8 5.2c-2.6-2.5-5.4-.7-5.4 3.1 0 4.7 2.4 11.6.2 14.4-2.2 2.8-5.3.6-4.4-2.6"/>
        <path d="M10.6 10.7h7.6" opacity=".5"/>
        <path d="M20.3 17.6v5.8M17.4 20.5h5.8" opacity=".65"/>
      </svg>`,
    integral: `
      <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M17.8 4.8c-2.6-2.5-5.4-.7-5.4 3.1 0 4.7 2.4 11.6.2 14.4-2.2 2.8-5.3.6-4.4-2.6"/>
        <path d="M20.4 11.1c2.5.2 3.2 3.2 1.3 5.1-1.7 1.7-4.5 2.4-7 2.1" opacity=".5"/>
        <path d="M4 23.5h20" opacity=".35"/>
      </svg>`,
    definite: `
      <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 23.5h20" opacity=".45"/>
        <path d="M5.2 19.4c3.4.1 4.2-4.6 7.1-7.7 2.6-2.8 5.3-4 10.6-3.1"/>
        <path d="M5.2 19.4c2.1 3.8 8.6 1 12.2-2.4 2.1-2 3.6-4.1 5.5-8.4" opacity=".32" stroke-dasharray="2.4 3"/>
        <path d="M7.2 16.7c1.9.8 3.4.4 5.2-1.2 2.2-2 4.2-4.4 7.6-4.4v8.5H7.2Z" fill="currentColor" opacity=".12" stroke="none"/>
      </svg>`,
    series: `
      <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21.6 5.2H9.5l6.3 8.7-6.1 8.9h12.1"/>
        <path d="M11.4 12.4h7.2M11.6 16.3h6.8" opacity=".28"/>
        <path d="M7.2 5.2H4.4M7.2 22.8H4.4" opacity=".55"/>
      </svg>`,
  };

  const MATH_MACROS = {
    "\\dd": "\\mathrm{d}",
    "\\R": "\\mathbb{R}",
  };

  /* ------------------------------------------------------------------------
     Utilities
     ------------------------------------------------------------------------ */

  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const toolById = (id) => TOOLS.find((tool) => tool.id === id);

  function renderMath(node, latex, display = false) {
    if (!node) return;
    if (!window.katex) {
      node.textContent = latex;
      return;
    }
    try {
      window.katex.render(latex, node, {
        displayMode: display,
        throwOnError: false,
        strict: "ignore",
        trust: false,
        macros: MATH_MACROS,
      });
    } catch (error) {
      node.textContent = latex;
    }
  }

  function renderAllMath(root = app) {
    root.querySelectorAll("[data-tex]").forEach((node) => {
      renderMath(node, node.dataset.tex, node.dataset.display === "true");
    });
  }

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => {
      toastEl.classList.remove("is-visible");
    }, 2200);
  }

  async function copyText(text) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast("已复制到剪贴板");
    } catch (error) {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
        showToast("已复制到剪贴板");
      } catch (fallbackError) {
        showToast("复制失败，请手动选择公式");
      }
      area.remove();
    }
  }

  function fmtAxis(value) {
    if (!Number.isFinite(value)) return "";
    if (value === 0) return "0";
    const abs = Math.abs(value);
    if (abs >= 10000 || abs < 0.001) {
      return value.toExponential(1).replace("e+", "e");
    }
    if (abs >= 100) return value.toFixed(0);
    if (abs >= 10) return value.toFixed(1).replace(/\.0$/, "");
    if (abs >= 1) return value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
    return value.toPrecision(2);
  }

  function quantile(sorted, q) {
    if (!sorted.length) return 0;
    const position = (sorted.length - 1) * q;
    const base = Math.floor(position);
    const rest = position - base;
    return sorted[base] + (sorted[base + 1] !== undefined ? (sorted[base + 1] - sorted[base]) * rest : 0);
  }

  function parseHash() {
    const raw = (window.location.hash || "").replace(/^#\/?/, "");
    if (!raw) return { page: "limit" };
    const [id, sub] = raw.split(":");
    return { page: id, sub };
  }

  function activeToolForRoute() {
    const parsed = parseHash();
    if (parsed.page === "integral") {
      const tool = TOOLS.find((item) => item.id === "integral");
      if (!tool) return null;
      if (parsed.sub === "definite") return { tool, mode: "definite" };
      if (parsed.sub === "indefinite") return { tool, mode: "indefinite" };
      return { tool, mode: null };
    }
    const tool = TOOLS.find((item) => item.id === parsed.page);
    return tool ? { tool, mode: null } : null;
  }

  /* ------------------------------------------------------------------------
     Home
     ------------------------------------------------------------------------ */

  function homeCard(tool, index) {
    const wide = Boolean(tool.wide);
    const route = tool.route || tool.id;
    return `
      <a class="tool-card${wide ? " tool-card--wide" : ""}" href="#/${route}" style="--i:${index}" aria-label="打开${tool.name}">
        <div class="card-main">
          <div class="card-top">
            <span class="icon-tile">${ICONS[tool.icon] || ICONS.limit}</span>
            <span class="card-badge">${esc(tool.badge)}</span>
          </div>
          <div class="card-body">
            <span class="card-index">${tool.eyebrow} / ${tool.index}</span>
            <h3>${esc(tool.name)}</h3>
            <p>${esc(tool.description)}</p>
          </div>
          <div class="card-foot">
            <span class="open-tool">
              打开工具
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M4 10h12M11 5l5 5-5 5"/>
              </svg>
            </span>
            <span class="card-meta">${esc(tool.meta)}</span>
          </div>
        </div>
        ${wide ? `
          <div class="wide-visual" aria-hidden="true">
            <div class="formula-line">
              <span class="formula-tag">Σ</span>
              <span data-tex="\\sum_{k=1}^{\\infty}\\frac{1}{k^2}=\\frac{\\pi^2}{6}"></span>
            </div>
            <div class="formula-line">
              <span class="formula-tag">Π</span>
              <span data-tex="\\prod_{k=2}^{\\infty}\\left(1-\\frac{1}{k^2}\\right)=\\frac{1}{2}"></span>
            </div>
            <span class="wide-note">有限项与无限项 · 闭式优先 · 部分和趋势</span>
          </div>` : ""}
      </a>`;
  }

  const DEMO_VIEW = {
    width: 640,
    height: 308,
    margin: { top: 22, right: 24, bottom: 34, left: 46 },
  };

  const demoNum = (value, digits = 3) => {
    if (!Number.isFinite(value)) return "—";
    return Number(value).toFixed(digits);
  };

  function demoScale(domain, range) {
    const [d0, d1] = domain;
    const [r0, r1] = range;
    return (value) => r0 + ((value - d0) / (d1 - d0)) * (r1 - r0);
  }

  function demoGridMarkup({ xScale, yScale, xTicks, xLabels, yTicks, yLabels, xTitle = "x", yTitle = "" }) {
    const { width, height, margin } = DEMO_VIEW;
    const plotW = width - margin.left - margin.right;
    const plotH = height - margin.top - margin.bottom;
    const horizontal = yTicks.map((tick, index) => {
      const y = yScale(tick);
      return `
        <line class="demo-grid-line" x1="${margin.left}" y1="${y.toFixed(2)}" x2="${(width - margin.right).toFixed(2)}" y2="${y.toFixed(2)}"></line>
        <text class="demo-tick-label" x="${margin.left - 8}" y="${(y + 3).toFixed(2)}" text-anchor="end">${esc(yLabels?.[index] ?? demoNum(tick, 2))}</text>`;
    }).join("");
    const vertical = xTicks.map((tick, index) => {
      const x = xScale(tick);
      return `
        <line class="demo-grid-line" x1="${x.toFixed(2)}" y1="${margin.top}" x2="${x.toFixed(2)}" y2="${(margin.top + plotH).toFixed(2)}"></line>
        <text class="demo-tick-label" x="${x.toFixed(2)}" y="${height - 9}" text-anchor="middle">${esc(xLabels?.[index] ?? demoNum(tick, 2))}</text>`;
    }).join("");
    return `
      <g aria-hidden="true">${horizontal}${vertical}</g>
      <line class="demo-axis-line" x1="${margin.left}" y1="${margin.top + plotH}" x2="${width - margin.right}" y2="${margin.top + plotH}"></line>
      <text class="demo-axis-title" x="${width - margin.right}" y="${margin.top - 8}" text-anchor="end">${esc(xTitle)}</text>
      ${yTitle ? `<text class="demo-axis-title" x="${margin.left}" y="${margin.top - 8}">${esc(yTitle)}</text>` : ""}`;
  }

  function demoReadoutMarkup(labels) {
    return labels.map((label, index) => `
      <div class="demo-metric${index === labels.length - 1 ? " is-result" : ""}">
        <span>${esc(label)}</span>
        <strong data-demo-metric="${index}">—</strong>
      </div>`).join("");
  }

  function demoSvg(content, label) {
    return `<svg class="demo-svg" viewBox="0 0 640 308" role="img" aria-label="${esc(label)}">${content}</svg>`;
  }

  function createLimitDemo() {
    const xDomain = [-4, 4];
    const yDomain = [-0.3, 1.12];
    const { width, margin } = DEMO_VIEW;
    const xScale = demoScale(xDomain, [margin.left, width - margin.right]);
    const yScale = demoScale(yDomain, [DEMO_VIEW.height - margin.bottom, margin.top]);
    const points = Array.from({ length: 260 }, (_, index) => {
      const x = xDomain[0] + ((xDomain[1] - xDomain[0]) * index) / 259;
      const y = Math.abs(x) < 1e-12 ? 1 : Math.sin(x) / x;
      return [x, y];
    });
    const path = points
      .map(([x, y], index) => `${index === 0 ? "M" : "L"}${xScale(x).toFixed(2)},${yScale(y).toFixed(2)}`)
      .join(" ");
    const grid = demoGridMarkup({
      xScale,
      yScale,
      xTicks: [-4, -2, 0, 2, 4],
      yTicks: [0, 0.25, 0.5, 0.75, 1],
      yLabels: ["0", "0.25", "0.50", "0.75", "1"],
      xTitle: "x",
      yTitle: "f(x)",
    });
    const guideY = yScale(1);
    const zeroX = xScale(0);

    return {
      kicker: "LIMIT / 01",
      caption: "左右两点同时向 0 靠近，函数值被夹在 1 附近。",
      formula: "\\lim_{x\\to 0}\\frac{\\sin x}{x}=1",
      hint: "蓝、绿两点从左右两侧靠近 x = 0，函数值同时靠近 1。",
      labels: ["趋近点 x", "sin x / x", "极限"],
      duration: 6600,
      hold: 1300,
      svg: demoSvg(`
        <defs>
          <linearGradient id="demo-limit-fill" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#1f5eff" stop-opacity="0"></stop>
            <stop offset=".5" stop-color="#1f5eff" stop-opacity=".08"></stop>
            <stop offset="1" stop-color="#1f5eff" stop-opacity="0"></stop>
          </linearGradient>
        </defs>
        ${grid}
        <rect class="demo-limit-wash" x="${zeroX - 90}" y="${margin.top}" width="180" height="${DEMO_VIEW.height - margin.top - margin.bottom}" fill="url(#demo-limit-fill)"></rect>
        <line class="demo-guide-line" x1="${margin.left}" y1="${guideY}" x2="${width - margin.right}" y2="${guideY}"></line>
        <text class="demo-guide-label" x="${width - margin.right}" y="${guideY - 6}" text-anchor="end">y = 1</text>
        <line class="demo-asymptote" x1="${zeroX}" y1="${margin.top}" x2="${zeroX}" y2="${DEMO_VIEW.height - margin.bottom}"></line>
        <text class="demo-asymptote-label" x="${zeroX + 7}" y="${DEMO_VIEW.height - margin.bottom - 8}">x = 0</text>
        <path class="demo-curve" pathLength="1" d="${path}"></path>
        <g class="demo-point-group demo-point-blue" data-demo-point="left">
          <circle class="demo-halo" r="10"></circle>
          <circle class="demo-dot" r="3.5"></circle>
        </g>
        <g class="demo-point-group demo-point-green" data-demo-point="right">
          <circle class="demo-halo" r="10"></circle>
          <circle class="demo-dot" r="3.5"></circle>
        </g>
      `, "sin(x)/x 在 x 趋于 0 时的函数图像"),
      init(root) {
        this.left = root.querySelector('[data-demo-point="left"]');
        this.right = root.querySelector('[data-demo-point="right"]');
      },
      update(phase) {
        const eased = 1 - Math.pow(1 - phase, 3);
        const offset = 0.035 + (1 - eased) * 2.765;
        const value = Math.sin(offset) / offset;
        const fade = phase < 0.04 ? phase / 0.04 : phase > 0.96 ? (1 - phase) / 0.04 : 1;
        const leftX = xScale(-offset);
        const rightX = xScale(offset);
        const leftY = yScale(value);
        const rightY = yScale(value);
        this.left?.setAttribute("transform", `translate(${leftX.toFixed(2)}, ${leftY.toFixed(2)})`);
        this.right?.setAttribute("transform", `translate(${rightX.toFixed(2)}, ${rightY.toFixed(2)})`);
        if (this.left) this.left.style.opacity = String(fade);
        if (this.right) this.right.style.opacity = String(fade);
        return [`±${demoNum(offset, 3)}`, demoNum(value, 5), "1"];
      },
      status(phase) {
        return phase > 0.92 ? "CONVERGED" : "APPROACHING";
      },
    };
  }

  function createSequenceDemo() {
    const count = 22;
    const values = Array.from({ length: count }, (_, index) => {
      const n = index + 1;
      return Math.pow(1 + 1 / n, n);
    });
    const xDomain = [0.5, 22.5];
    const yDomain = [1.9, 2.85];
    const { width, height, margin } = DEMO_VIEW;
    const xScale = demoScale(xDomain, [margin.left, width - margin.right]);
    const yScale = demoScale(yDomain, [height - margin.bottom, margin.top]);
    const eLine = yScale(Math.E);
    const dots = values.map((value, index) => {
      const n = index + 1;
      return `<circle class="demo-seq-dot" data-demo-dot="${index}" cx="${xScale(n).toFixed(2)}" cy="${yScale(value).toFixed(2)}" r="3.4"></circle>`;
    }).join("");
    const path = values
      .map((value, index) => `${index === 0 ? "M" : "L"}${xScale(index + 1).toFixed(2)},${yScale(value).toFixed(2)}`)
      .join(" ");
    const grid = demoGridMarkup({
      xScale,
      yScale,
      xTicks: [1, 5, 10, 15, 20],
      yTicks: [2, 2.2, 2.4, 2.6, 2.8],
      yLabels: ["2.0", "2.2", "2.4", "2.6", "2.8"],
      xTitle: "n",
      yTitle: "aₙ",
    });

    return {
      kicker: "SEQUENCE / 02",
      caption: "n 增大时，(1 + 1/n)ⁿ 逐项靠近 e，但每一项都仍在极限线下方。",
      formula: "a_n=\\left(1+\\frac{1}{n}\\right)^n\\to e",
      hint: "每增加一个 n，点向上移动；虚线 e 是它不断靠近的极限。",
      labels: ["当前 n", "aₙ", "极限"],
      duration: 6200,
      hold: 1300,
      svg: demoSvg(`
        ${grid}
        <line class="demo-guide-line is-green" x1="${margin.left}" y1="${eLine}" x2="${width - margin.right}" y2="${eLine}"></line>
        <text class="demo-guide-label is-green" x="${width - margin.right}" y="${eLine - 6}" text-anchor="end">e ≈ 2.718</text>
        <path class="demo-trend" pathLength="1" d="${path}"></path>
        <line class="demo-cursor" data-demo-cursor x1="${xScale(1)}" y1="${height - margin.bottom}" x2="${xScale(1)}" y2="${margin.top}"></line>
        ${dots}
      `, "数列 (1+1/n)^n 逐渐逼近 e 的散点图"),
      init(root) {
        this.dots = [...root.querySelectorAll("[data-demo-dot]")];
        this.cursor = root.querySelector("[data-demo-cursor]");
        this.lastIndex = -1;
      },
      update(phase) {
        const current = 1 + Math.floor(phase * (count - 1));
        if (current !== this.lastIndex) {
          this.lastIndex = current;
          this.dots.forEach((dot, index) => {
            dot.classList.toggle("is-on", index < current);
            dot.classList.toggle("is-current", index === current - 1);
          });
          if (this.cursor) {
            const x = xScale(current);
            this.cursor.setAttribute("x1", x.toFixed(2));
            this.cursor.setAttribute("x2", x.toFixed(2));
          }
        }
        return [String(current), demoNum(values[current - 1], 4), "e ≈ 2.7183"];
      },
      status(phase) {
        return phase > 0.94 ? "NEAR e" : "CONVERGING";
      },
    };
  }

  function createAreaDemo() {
    const xDomain = [0, Math.PI];
    const yDomain = [-0.08, 1.12];
    const { width, height, margin } = DEMO_VIEW;
    const xScale = demoScale(xDomain, [margin.left, width - margin.right]);
    const yScale = demoScale(yDomain, [height - margin.bottom, margin.top]);
    const points = Array.from({ length: 200 }, (_, index) => {
      const x = (Math.PI * index) / 199;
      return [x, Math.sin(x)];
    });
    const curvePath = points
      .map(([x, y], index) => `${index === 0 ? "M" : "L"}${xScale(x).toFixed(2)},${yScale(y).toFixed(2)}`)
      .join(" ");
    const areaPath = `M${xScale(0).toFixed(2)},${yScale(0).toFixed(2)} ` +
      points.map(([x, y]) => `L${xScale(x).toFixed(2)},${yScale(y).toFixed(2)}`).join(" ") +
      ` L${xScale(Math.PI).toFixed(2)},${yScale(0).toFixed(2)} Z`;
    const grid = demoGridMarkup({
      xScale,
      yScale,
      xTicks: [0, Math.PI / 2, Math.PI],
      xLabels: ["0", "π/2", "π"],
      yTicks: [0, 0.5, 1],
      yLabels: ["0", "0.5", "1"],
      xTitle: "x",
      yTitle: "sin x",
    });

    return {
      kicker: "INTEGRAL / 03",
      caption: "把积分上限 b 从 0 推到 π，蓝色面积持续累积，最终恰好等于 2。",
      formula: "\\int_0^{\\pi}\\sin x\\,dx=2",
      hint: "竖线扫过曲线，线与坐标轴之间的蓝色面积就是积分值。",
      labels: ["上限 b", "∫₀ᵇ sin x dx", "整块面积"],
      duration: 6800,
      hold: 1400,
      svg: demoSvg(`
        <defs>
          <linearGradient id="demo-area-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#1f5eff" stop-opacity=".32"></stop>
            <stop offset="1" stop-color="#1f5eff" stop-opacity=".06"></stop>
          </linearGradient>
          <clipPath id="demo-area-clip" clipPathUnits="userSpaceOnUse">
            <rect data-demo-clip x="${margin.left}" y="${margin.top}" width="0" height="${height - margin.top - margin.bottom}"></rect>
          </clipPath>
        </defs>
        ${grid}
        <g clip-path="url(#demo-area-clip)">
          <path class="demo-area-fill" d="${areaPath}"></path>
        </g>
        <path class="demo-curve" pathLength="1" d="${curvePath}"></path>
        <g class="demo-boundary" data-demo-boundary>
          <line class="demo-boundary-line" x1="${margin.left}" y1="${height - margin.bottom}" x2="${margin.left}" y2="${margin.top}"></line>
          <circle class="demo-boundary-dot" cx="${margin.left}" cy="${yScale(0)}" r="4"></circle>
        </g>
      `, "sin x 从 0 到 π 的积分面积动画"),
      init(root) {
        this.clip = root.querySelector("[data-demo-clip]");
        this.boundary = root.querySelector("[data-demo-boundary]");
        this.line = root.querySelector(".demo-boundary-line");
        this.dot = root.querySelector(".demo-boundary-dot");
      },
      update(phase) {
        const eased = phase < 0.5 ? 2 * phase * phase : 1 - Math.pow(-2 * phase + 2, 2) / 2;
        const b = eased * Math.PI;
        const x = xScale(b);
        const value = 1 - Math.cos(b);
        const plotW = width - margin.left - margin.right;
        if (this.clip) this.clip.setAttribute("width", (x - margin.left).toFixed(2));
        if (this.line) {
          this.line.setAttribute("x1", x.toFixed(2));
          this.line.setAttribute("x2", x.toFixed(2));
        }
        if (this.dot) {
          this.dot.setAttribute("cx", x.toFixed(2));
          this.dot.setAttribute("cy", yScale(Math.sin(b)).toFixed(2));
          this.dot.style.opacity = phase < 0.015 ? "0" : "1";
        }
        if (this.boundary) this.boundary.style.opacity = phase < 0.015 ? "0" : "1";
        return [demoNum(b, 2), demoNum(value, 3), "2.000"];
      },
      status(phase) {
        return phase > 0.94 ? "TOTAL = 2" : "ACCUMULATING";
      },
    };
  }

  function createSeriesDemo() {
    const count = 20;
    let sum = 0;
    const partials = Array.from({ length: count }, (_, index) => {
      const k = index + 1;
      sum += 1 / (k * k);
      return sum;
    });
    const limit = (Math.PI * Math.PI) / 6;
    const xDomain = [0.5, 20.5];
    const yDomain = [0, 1.8];
    const { width, height, margin } = DEMO_VIEW;
    const xScale = demoScale(xDomain, [margin.left, width - margin.right]);
    const yScale = demoScale(yDomain, [height - margin.bottom, margin.top]);
    const plotW = width - margin.left - margin.right;
    const step = plotW / count;
    const barWidth = Math.min(15, step * 0.56);
    const limitY = yScale(limit);
    const bars = partials.map((value, index) => {
      const k = index + 1;
      const x = xScale(k) - barWidth / 2;
      const y = yScale(value);
      const h = height - margin.bottom - y;
      return `
        <rect class="demo-bar-ghost" x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barWidth.toFixed(2)}" height="${h.toFixed(2)}" rx="2"></rect>
        <rect class="demo-bar" data-demo-bar="${index}" x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barWidth.toFixed(2)}" height="${h.toFixed(2)}" rx="2"></rect>`;
    }).join("");
    const grid = demoGridMarkup({
      xScale,
      yScale,
      xTicks: [1, 5, 10, 15, 20],
      yTicks: [0, 0.4, 0.8, 1.2, 1.6],
      yLabels: ["0", "0.4", "0.8", "1.2", "1.6"],
      xTitle: "k",
      yTitle: "Sₖ",
    });

    return {
      kicker: "SERIES / 04",
      caption: "逐项加入 1/k²，部分和不断抬升，但始终留在 π²/6 这条极限线下方。",
      formula: "\\sum_{k=1}^{\\infty}\\frac{1}{k^2}=\\frac{\\pi^2}{6}",
      hint: "柱子逐根升高，部分和越来越接近，但不会越过 π²/6。",
      labels: ["当前 N", "S_N", "总和"],
      duration: 6200,
      hold: 1400,
      svg: demoSvg(`
        <defs>
          <linearGradient id="demo-bar-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#4b82ff"></stop>
            <stop offset="1" stop-color="#1f5eff"></stop>
          </linearGradient>
        </defs>
        ${grid}
        <line class="demo-guide-line is-green" x1="${margin.left}" y1="${limitY}" x2="${width - margin.right}" y2="${limitY}"></line>
        <text class="demo-guide-label is-green" x="${width - margin.right}" y="${limitY - 6}" text-anchor="end">π²/6 ≈ 1.645</text>
        ${bars}
      `, "级数 1/k^2 的部分和柱状图趋近 pi^2/6"),
      init(root) {
        this.bars = [...root.querySelectorAll("[data-demo-bar]")];
        this.lastIndex = -1;
      },
      update(phase) {
        const current = 1 + Math.floor(phase * (count - 1));
        if (current !== this.lastIndex) {
          this.lastIndex = current;
          this.bars.forEach((bar, index) => {
            bar.classList.toggle("is-on", index < current);
            bar.classList.toggle("is-current", index === current - 1);
          });
        }
        return [String(current), demoNum(partials[current - 1], 4), "1.6449"];
      },
      status(phase) {
        return phase > 0.94 ? "NEAR LIMIT" : "SUMMING";
      },
    };
  }

  function createDemoScene(key) {
    if (key === "sequence") return createSequenceDemo();
    if (key === "area") return createAreaDemo();
    if (key === "series") return createSeriesDemo();
    return createLimitDemo();
  }

  let demoController = null;

  function teardownDemoLab() {
    if (!demoController) return;
    window.cancelAnimationFrame(demoController.raf);
    demoController.observer?.disconnect();
    demoController = null;
  }

  function initDemoLab() {
    teardownDemoLab();
    const lab = document.getElementById("demo-lab");
    if (!lab) return;
    const canvas = document.getElementById("demo-canvas");
    const readout = document.getElementById("demo-readout");
    const caption = document.getElementById("demo-caption");
    const kicker = document.getElementById("demo-kicker");
    const formula = document.getElementById("demo-formula");
    const hint = document.getElementById("demo-hint");
    const status = document.getElementById("demo-status");
    const statusText = status?.querySelector("span");
    const progress = document.getElementById("demo-progress-fill");
    const toggle = lab.querySelector("[data-demo-toggle]");
    const stage = document.getElementById("demo-stage");
    const tabs = [...lab.querySelectorAll("[data-demo-key]")];
    if (!canvas || !readout || !caption || !stage) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const controller = {
      key: "limit",
      scene: null,
      phase: reduceMotion ? 1 : 0,
      holding: reduceMotion,
      holdLeft: 0,
      paused: reduceMotion,
      visible: false,
      last: null,
      raf: 0,
      observer: null,
      values: [],
      reduceMotion,
    };
    demoController = controller;

    function updateToggle() {
      if (!toggle) return;
      toggle.setAttribute("aria-pressed", String(controller.paused));
      toggle.innerHTML = controller.paused
        ? `<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.8 2.8 11 7l-6.2 4.2V2.8Z"></path></svg><span>播放</span>`
        : `<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M5 3.2v7.6M9 3.2v7.6"></path></svg><span>暂停</span>`;
    }

    function applyPhase() {
      const values = controller.scene.update(controller.phase) || [];
      controller.values = values;
      const metrics = readout.querySelectorAll("[data-demo-metric]");
      values.forEach((value, index) => {
        if (metrics[index]) metrics[index].textContent = value;
      });
      if (statusText) statusText.textContent = controller.scene.status(controller.phase);
      status?.classList.toggle("is-done", controller.phase > 0.92);
      if (progress) progress.style.transform = `scaleX(${controller.phase.toFixed(4)})`;
    }

    function startLoop() {
      if (!controller.visible || controller.paused || controller.raf) return;
      controller.last = null;
      const tick = (now) => {
        if (!demoController || demoController !== controller || !controller.visible || controller.paused) {
          controller.raf = 0;
          return;
        }
        if (!canvas.isConnected) {
          teardownDemoLab();
          return;
        }
        if (controller.last === null) controller.last = now;
        const dt = Math.min(now - controller.last, 64);
        controller.last = now;
        if (controller.holding) {
          controller.holdLeft -= dt;
          if (controller.holdLeft <= 0) {
            controller.phase = 0;
            controller.holding = false;
            controller.holdLeft = controller.scene.hold;
          }
        } else {
          controller.phase += dt / controller.scene.duration;
          if (controller.phase >= 1) {
            controller.phase = 1;
            controller.holding = true;
            controller.holdLeft = controller.scene.hold;
          }
        }
        applyPhase();
        controller.raf = window.requestAnimationFrame(tick);
      };
      controller.raf = window.requestAnimationFrame(tick);
    }

    function stopLoop() {
      window.cancelAnimationFrame(controller.raf);
      controller.raf = 0;
      controller.last = null;
    }

    function renderScene(key, resetPhase = true) {
      const scene = createDemoScene(key);
      controller.scene = scene;
      if (resetPhase) {
        controller.phase = controller.reduceMotion ? 1 : 0;
        controller.holding = controller.reduceMotion;
        controller.holdLeft = scene.hold;
      }
      canvas.innerHTML = scene.svg;
      readout.innerHTML = demoReadoutMarkup(scene.labels);
      caption.textContent = scene.caption;
      if (kicker) kicker.textContent = scene.kicker;
      if (hint) hint.textContent = scene.hint || "";
      if (formula) {
        formula.innerHTML = "";
        formula.dataset.tex = scene.formula || "";
        if (scene.formula) renderMath(formula, scene.formula, false);
      }
      stage.setAttribute("aria-labelledby", `demo-tab-${key}`);
      scene.init?.(canvas);
      applyPhase();
      stage.classList.remove("is-switching");
      void stage.offsetWidth;
      stage.classList.add("is-switching");
    }

    function setActive(key) {
      const tab = DEMO_TABS.find((item) => item.id === key) || DEMO_TABS[0];
      controller.key = tab.id;
      tabs.forEach((button) => {
        const active = button.dataset.demoKey === tab.id;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-selected", String(active));
      });
      stopLoop();
      renderScene(tab.id);
      if (!controller.paused) startLoop();
    }

    tabs.forEach((button) => {
      button.addEventListener("click", () => setActive(button.dataset.demoKey));
      button.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const currentIndex = tabs.indexOf(button);
        const direction = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
        const next = tabs[(currentIndex + direction + tabs.length) % tabs.length];
        next.focus();
        setActive(next.dataset.demoKey);
      });
    });

    toggle?.addEventListener("click", () => {
      controller.paused = !controller.paused;
      if (controller.paused) {
        stopLoop();
      } else {
        if (controller.phase >= 1) {
          controller.phase = 0;
          controller.holding = false;
          controller.holdLeft = controller.scene.hold;
        }
        applyPhase();
        startLoop();
      }
      updateToggle();
    });

    controller.observer = new IntersectionObserver((entries) => {
      const entry = entries[0];
      controller.visible = entry.isIntersecting;
      if (controller.visible && !controller.paused) startLoop();
      else stopLoop();
    }, { threshold: 0.18 });
    controller.observer.observe(lab);

    renderScene("limit");
    updateToggle();
  }

  function demoLabMarkup() {
    return `
      <section class="demo-lab" id="demo-lab" aria-labelledby="demo-title">
        <div class="demo-shell">
          <aside class="demo-rail">
            <div class="demo-rail-head">
              <span class="section-kicker">VISUAL DEMOS / 动态演示</span>
              <h2 id="demo-title">把“趋近”看见</h2>
              <p>四段循环动画，把极限、收敛、累积与逼近放到同一张坐标纸上。</p>
            </div>
            <div class="demo-tabs" role="tablist" aria-label="演示主题">
              ${DEMO_TABS.map((tab, index) => `
                <button type="button" class="demo-tab${index === 0 ? " is-active" : ""}" role="tab"
                  id="demo-tab-${tab.id}" aria-selected="${index === 0}" aria-controls="demo-stage"
                  data-demo-key="${tab.id}">
                  <span class="demo-tab-index">${tab.index}</span>
                  <span class="demo-tab-copy"><strong>${tab.name}</strong><small>${tab.note}</small></span>
                  <span class="demo-tab-arrow" aria-hidden="true">→</span>
                </button>`).join("")}
            </div>
            <div class="demo-rail-extra">
              <span class="demo-formula-label">当前关系</span>
              <div class="demo-formula" id="demo-formula"></div>
              <p class="demo-hint" id="demo-hint"></p>
            </div>
            <div class="demo-controls">
              <button type="button" class="demo-toggle" data-demo-toggle aria-pressed="false">
                <svg class="demo-pause-icon" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M5 3.2v7.6M9 3.2v7.6"/></svg>
                <span>暂停</span>
              </button>
              <div class="demo-progress" aria-hidden="true">
                <span id="demo-progress-fill"></span>
              </div>
            </div>
          </aside>
          <div class="demo-stage" id="demo-stage" role="tabpanel" aria-labelledby="demo-tab-limit">
            <div class="demo-stage-top">
              <span class="demo-kicker" id="demo-kicker">LIMIT / 01</span>
              <span class="demo-status" id="demo-status"><i></i><span>APPROACHING</span></span>
            </div>
            <div class="demo-canvas" id="demo-canvas" aria-hidden="true"></div>
            <div class="demo-readout" id="demo-readout" aria-hidden="true"></div>
            <p class="demo-caption" id="demo-caption">左右两点同时向 0 靠近，函数值被夹在 1 附近。</p>
          </div>
        </div>
      </section>`;
  }

  function renderHome() {
    document.title = "数学分析 · 符号计算工作台";
    state.currentResult = null;
    app.innerHTML = `
      <div class="page-shell">
        <section class="home">
          <div class="hero">
            <div class="hero-copy">
              <span class="eyebrow">MATHEMATICAL ANALYSIS</span>
              <h1>数学分析<span class="title-dot">.</span></h1>
              <p>极限、积分与级数的符号计算工作台。<strong>输入式子，得到可以推导的解析解</strong>，再用数值与图像交叉验证。</p>
              <div class="hero-proof">
                <span class="proof-item">
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 8.5 3 3 7-7"/></svg>
                  解析解优先
                </span>
                <span class="proof-item">
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M2 13V9M6 13V6M10 13V3M14 13v-2"/></svg>
                  数值交叉验证
                </span>
                <span class="proof-item">
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M8 2v12M2 8h12"/></svg>
                  本地符号引擎
                </span>
              </div>
            </div>
            <div class="hero-side">
              <div class="engine-board">
                <div class="board-top">
                  <span class="board-label">LIVE / SYMBOLIC ENGINE</span>
                  <span class="board-live">READY</span>
                </div>
                <div class="board-formula" data-tex="\\lim_{x\\to 0}\\frac{\\sin x}{x}=1"></div>
                <div class="board-meta">
                  <span>SymPy 1.14</span>
                  <span class="meta-divider"></span>
                  <span>LaTeX OUTPUT</span>
                  <span class="meta-divider"></span>
                  <span>LOCAL</span>
                </div>
              </div>
            </div>
          </div>

          ${demoLabMarkup()}

          <div class="section-head">
            <div class="section-head-left">
              <span class="section-kicker">TOOLKIT / 工具集</span>
              <h2>选择计算模块</h2>
            </div>
            <span class="count-pill">共 <strong>4</strong> 个模块</span>
          </div>

          <div class="tool-grid">
            ${TOOLS.map(homeCard).join("")}
          </div>
        </section>
      </div>`;
    renderAllMath(app);
    initDemoLab();
  }

  /* ------------------------------------------------------------------------
     Form templates
     ------------------------------------------------------------------------ */

  function fieldShell({ id, label, prefix, value, placeholder, note, type = "text", attrs = "" }) {
    return `
      <div class="field">
        <label class="field-label" for="${id}">${label}</label>
        <div class="input-shell">
          ${prefix ? `<span class="input-prefix">${prefix}</span>` : ""}
          <input id="${id}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" spellcheck="false" autocomplete="off" inputmode="text" ${attrs}>
        </div>
        ${note ? `<span class="input-note">${note}</span>` : ""}
      </div>`;
  }

  function examplesMarkup(items, modeAttr = "") {
    return `
      <div class="examples">
        <span class="examples-label">试一试</span>
        ${items.map((item) => `
          <button type="button" class="chip" data-example ${modeAttr} ${item.attrs || ""}>${esc(item.label)}</button>
        `).join("")}
      </div>`;
  }

  function limitForm(v) {
    const directions = [
      ["both", "双侧"],
      ["left", "左极限"],
      ["right", "右极限"],
    ];
    return `
      <form class="tool-form" id="tool-form" data-tool="limit" novalidate>
        <div class="form-head">
          <span class="step-badge">01</span>
          <div>
            <h2>输入函数与极限点</h2>
            <p>支持 x → a、x → ±∞，以及单侧极限。</p>
          </div>
        </div>

        ${fieldShell({
          id: "limit-expr",
          label: '函数表达式 <code>f(x)</code>',
          prefix: "f(x) =",
          value: v.expr,
          placeholder: "例如 sin(x)/x",
          attrs: 'data-field="expr"',
        })}

        <div class="field-row">
          <div class="field">
            <label class="field-label" for="limit-point">极限点 <em>a</em></label>
            <div class="input-shell">
              <span class="input-prefix">x →</span>
              <input id="limit-point" type="text" value="${esc(v.point)}" placeholder="0, pi/2, oo" spellcheck="false" autocomplete="off" data-field="point">
            </div>
            <span class="input-note">可输入 0、pi/2、oo、-oo</span>
          </div>
          <div class="field">
            <span class="field-label">趋近方式</span>
            <div class="segmented" id="direction-seg" role="group" aria-label="趋近方式">
              ${directions.map(([key, label]) => `
                <button type="button" data-direction="${key}" class="${v.direction === key ? "is-active" : ""}">${label}</button>
              `).join("")}
            </div>
            <span class="input-note">在无穷远处自动使用双侧</span>
          </div>
        </div>

        <div class="examples">
          <span class="examples-label">试一试</span>
          <button type="button" class="chip" data-example data-expr="sin(x)/x" data-point="0" data-direction="both">sin(x)/x</button>
          <button type="button" class="chip" data-example data-expr="(1+1/x)^x" data-point="oo" data-direction="both">(1+1/x)^x</button>
          <button type="button" class="chip" data-example data-expr="(1-cos(x))/x^2" data-point="0" data-direction="both">(1-cos x)/x²</button>
          <button type="button" class="chip" data-example data-expr="abs(x)/x" data-point="0" data-direction="both">|x|/x</button>
        </div>

        <button type="submit" class="calc-button" id="calc-button">
          <span class="button-label">计算极限</span>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5"/></svg>
          <kbd class="shortcut">Ctrl ↵</kbd>
        </button>
        <p class="form-hint">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="M8 7.2v3.4M8 5.2v.1"/></svg>
          支持 sin、cos、tan、ln、exp、sqrt、abs、^ 等写法。
        </p>
        <div class="form-footnote">结果会同时给出单侧极限、数值验证与局部趋势；数值仅用于交叉验证。</div>
      </form>`;
  }

  function sequenceForm(v) {
    const explicitItems = [
      { label: "(1+1/n)^n", attrs: 'data-expr="(1+1/n)^n"' },
      { label: "n^(1/n)", attrs: 'data-expr="n^(1/n)"' },
      { label: "(2^n+3^n)^(1/n)", attrs: 'data-expr="(2^n+3^n)^(1/n)"' },
    ];
    const recurrenceItems = [
      { label: "aₙ₊₁=(aₙ+2/aₙ)/2", attrs: 'data-rhs="(a+2/a)/2" data-initial="1"' },
      { label: "aₙ₊₁=aₙ/2+1", attrs: 'data-rhs="0.5*a+1" data-initial="1"' },
      { label: "aₙ₊₁=aₙ²/2", attrs: 'data-rhs="a^2/2" data-initial="1"' },
    ];
    return `
      <form class="tool-form" id="tool-form" data-tool="sequence" novalidate>
        <div class="form-head">
          <span class="step-badge">02</span>
          <div>
            <h2>输入数列</h2>
            <p>通项、递推，或含 aₙ 的极限式，极限都取 n → ∞。</p>
          </div>
        </div>

        <div class="tabs" id="sequence-tabs" role="tablist" aria-label="数列计算方式">
          <button type="button" role="tab" data-mode="explicit" class="${v.mode === "explicit" ? "is-active" : ""}">通项公式</button>
          <button type="button" role="tab" data-mode="recurrence" class="${v.mode === "recurrence" ? "is-active" : ""}">递推公式</button>
          <button type="button" role="tab" data-mode="target" class="${v.mode === "target" ? "is-active" : ""}">极限式</button>
        </div>

        <div class="field-group ${v.mode === "explicit" ? "is-visible" : ""}" data-group="explicit" style="margin-top:16px">
          ${fieldShell({
            id: "sequence-expr",
            label: '通项 <code>aₙ</code>',
            prefix: "aₙ =",
            value: v.expr,
            placeholder: "例如 (1+1/n)^n",
            attrs: 'data-field="expr"',
          })}
        </div>

        <div class="field-group ${v.mode === "recurrence" ? "is-visible" : ""}" data-group="recurrence" style="margin-top:16px">
          ${fieldShell({
            id: "sequence-rhs",
            label: '递推式 <code>aₙ₊₁ = f(aₙ)</code>',
            prefix: "aₙ₊₁ =",
            value: v.rhs,
            placeholder: "例如 (a+2/a)/2",
            attrs: 'data-field="rhs"',
          })}
          ${fieldShell({
            id: "sequence-initial",
            label: '初始值 <code>a₁</code>',
            prefix: "a₁ =",
            value: v.initial,
            placeholder: "例如 1",
            attrs: 'data-field="initial"',
          })}
        </div>

        <div class="field-group ${v.mode === "target" ? "is-visible" : ""}" data-group="target" style="margin-top:16px">
          <div class="field">
            <span class="field-label">数列定义</span>
            <div class="segmented" id="sequence-definition" role="group" aria-label="极限式中的数列定义">
              <button type="button" data-definition="explicit" class="${v.definition === "explicit" ? "is-active" : ""}">用通项</button>
              <button type="button" data-definition="recurrence" class="${v.definition === "recurrence" ? "is-active" : ""}">用递推</button>
            </div>
          </div>

          <div class="field-group ${v.definition === "explicit" ? "is-visible" : ""}" data-target-group="explicit">
            ${fieldShell({
              id: "sequence-target-expr",
              label: '通项 <code>aₙ</code>',
              prefix: "aₙ =",
              value: v.targetExpr,
              placeholder: "例如 1/n",
              attrs: 'data-field="targetExpr"',
            })}
          </div>

          <div class="field-group ${v.definition === "recurrence" ? "is-visible" : ""}" data-target-group="recurrence">
            ${fieldShell({
              id: "sequence-target-rhs",
              label: '递推式 <code>aₙ₊₁ = f(aₙ)</code>',
              prefix: "aₙ₊₁ =",
              value: v.targetRhs,
              placeholder: "例如 sin(a)",
              attrs: 'data-field="targetRhs"',
            })}
            ${fieldShell({
              id: "sequence-target-initial",
              label: '初始值 <code>a₁</code>',
              prefix: "a₁ =",
              value: v.targetInitial,
              placeholder: "例如 1",
              attrs: 'data-field="targetInitial"',
            })}
          </div>

          <div class="field">
            <label class="field-label" for="sequence-target">极限式子 <em>n → ∞</em></label>
            <div class="input-shell">
              <span class="input-prefix">lim</span>
              <input id="sequence-target" type="text" value="${esc(v.target)}" placeholder="例如 n*a^2" spellcheck="false" autocomplete="off" data-field="target">
            </div>
            <span class="input-note">用 a 表示 aₙ，可写 n*a^2、n*x_n^2 等；结果为该式的极限。</span>
          </div>
        </div>

        <div class="examples" data-example-mode="explicit" ${v.mode === "explicit" ? "" : "hidden"}>
          <span class="examples-label">试一试</span>
          ${explicitItems.map((item) => `<button type="button" class="chip" data-example ${item.attrs}>${esc(item.label)}</button>`).join("")}
        </div>
        <div class="examples" data-example-mode="recurrence" ${v.mode === "recurrence" ? "" : "hidden"}>
          <span class="examples-label">试一试</span>
          ${recurrenceItems.map((item) => `<button type="button" class="chip" data-example ${item.attrs}>${esc(item.label)}</button>`).join("")}
        </div>
        <div class="examples" data-example-mode="target" ${v.mode === "target" ? "" : "hidden"}>
          <span class="examples-label">试一试</span>
          <button type="button" class="chip" data-example data-target-example data-target-definition="recurrence"
            data-target-rhs="sin(a)" data-target-initial="1" data-target="n*a^2">xₙ₊₁=sin xₙ · n xₙ²</button>
          <button type="button" class="chip" data-example data-target-example data-target-definition="explicit"
            data-target-expr="1/n" data-target="n*a">aₙ=1/n · n aₙ</button>
          <button type="button" class="chip" data-example data-target-example data-target-definition="explicit"
            data-target-expr="(1+1/n)^n" data-target="n*(a-E)">aₙ=(1+1/n)ⁿ · n(aₙ−e)</button>
        </div>

        <button type="submit" class="calc-button" id="calc-button">
          <span class="button-label">${v.mode === "target" ? "计算极限式" : "计算数列极限"}</span>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5"/></svg>
          <kbd class="shortcut">Ctrl ↵</kbd>
        </button>
        <p class="form-hint">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="M8 7.2v3.4M8 5.2v.1"/></svg>
          递推式与极限式中的 a 表示当前项；目标式也可以写 x_n。
        </p>
        <div class="form-footnote">极限式模式会先尝试通项代入；递推定义则使用渐近主项与数值外推交叉验证。</div>
      </form>`;
  }

  function integralForm(v) {
    const isDefinite = v.mode === "definite";
    return `
      <form class="tool-form" id="tool-form" data-tool="integral" novalidate>
        <div class="form-head">
          <span class="step-badge">03</span>
          <div>
            <h2>输入被积函数</h2>
            <p>选择不定积分或定积分；定积分会附上矩形逼近演示。</p>
          </div>
        </div>

        <div class="tabs" id="integral-tabs" role="tablist" aria-label="积分类型">
          <button type="button" role="tab" data-mode="indefinite" class="${!isDefinite ? "is-active" : ""}">不定积分</button>
          <button type="button" role="tab" data-mode="definite" class="${isDefinite ? "is-active" : ""}">定积分</button>
        </div>

        <div style="margin-top:16px">
          ${fieldShell({
            id: "integral-expr",
            label: '被积函数 <code>f(x)</code>',
            prefix: "∫",
            value: v.expr,
            placeholder: "例如 x*exp(x)",
            attrs: 'data-field="expr"',
          })}
        </div>

        <div class="field-group ${isDefinite ? "is-visible" : ""}" data-group="definite">
          <div class="field-row">
            <div class="field">
              <label class="field-label" for="integral-lower">下限 <em>a</em></label>
              <div class="input-shell"><input id="integral-lower" type="text" value="${esc(v.lower)}" placeholder="0 或 -oo" spellcheck="false" autocomplete="off" data-field="lower"></div>
            </div>
            <div class="field">
              <label class="field-label" for="integral-upper">上限 <em>b</em></label>
              <div class="input-shell">
                <input id="integral-upper" type="text" value="${esc(v.upper)}" placeholder="1 或 oo" spellcheck="false" autocomplete="off" data-field="upper">
                <button type="button" class="inline-action" data-infinity="integral-upper" title="设为无穷大">∞</button>
              </div>
            </div>
          </div>
          <span class="input-note">上限可输入 oo；若区间内有瑕点，会按反常积分判断收敛性。</span>
        </div>

        <div class="examples" data-example-mode="indefinite" ${isDefinite ? "hidden" : ""}>
          <span class="examples-label">试一试</span>
          <button type="button" class="chip" data-example data-expr="x*exp(x)">x·eˣ</button>
          <button type="button" class="chip" data-example data-expr="1/(1+x^2)">1/(1+x²)</button>
          <button type="button" class="chip" data-example data-expr="log(x)">ln x</button>
          <button type="button" class="chip" data-example data-expr="sin(x)^2">sin²x</button>
        </div>
        <div class="examples" data-example-mode="definite" ${isDefinite ? "" : "hidden"}>
          <span class="examples-label">试一试</span>
          <button type="button" class="chip" data-example data-expr="exp(-x^2)" data-lower="-oo" data-upper="oo">e⁻ˣ² / ℝ</button>
          <button type="button" class="chip" data-example data-expr="sin(x)/x" data-lower="0" data-upper="oo">sin x / x / ∞</button>
          <button type="button" class="chip" data-example data-expr="1/(1+x^2)" data-lower="0" data-upper="1">1/(1+x²) / [0,1]</button>
          <button type="button" class="chip" data-example data-expr="1/x" data-lower="-1" data-upper="1">1/x / [-1,1]</button>
        </div>

        <button type="submit" class="calc-button" id="calc-button">
          <span class="button-label">${isDefinite ? "计算定积分" : "计算不定积分"}</span>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5"/></svg>
          <kbd class="shortcut">Ctrl ↵</kbd>
        </button>
        <p class="form-hint">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="M8 7.2v3.4M8 5.2v.1"/></svg>
          有理函数、三角积分、换元与分部积分会自动匹配。
        </p>
        <div class="form-footnote">若不存在初等原函数，页面会标注并保留特殊函数形式；定积分则降级为高精度数值结果。</div>
      </form>`;
  }

  function seriesForm(v) {
    const isProduct = v.op === "product";
    return `
      <form class="tool-form" id="tool-form" data-tool="series" novalidate>
        <div class="form-head">
          <span class="step-badge">04</span>
          <div>
            <h2>输入通项与范围</h2>
            <p>上界填 oo 即按无限项处理。</p>
          </div>
        </div>

        <div class="segmented" id="series-op" role="group" aria-label="运算类型">
          <button type="button" data-op="sum" class="${!isProduct ? "is-active" : ""}">Σ 求和</button>
          <button type="button" data-op="product" class="${isProduct ? "is-active" : ""}">Π 连乘</button>
        </div>

        <div style="margin-top:16px">
          ${fieldShell({
            id: "series-expr",
            label: '通项 <code>uₖ</code>',
            prefix: isProduct ? "Π" : "Σ",
            value: v.expr,
            placeholder: "例如 1/k^2",
            attrs: 'data-field="expr"',
          })}
        </div>

        <div class="field-row">
          <div class="field">
            <label class="field-label" for="series-lower">下界 <em>k =</em></label>
            <div class="input-shell"><input id="series-lower" type="text" value="${esc(v.lower)}" placeholder="1" spellcheck="false" autocomplete="off" data-field="lower"></div>
          </div>
          <div class="field">
            <label class="field-label" for="series-upper">上界 <em>k =</em></label>
            <div class="input-shell">
              <input id="series-upper" type="text" value="${esc(v.upper)}" placeholder="10 或 oo" spellcheck="false" autocomplete="off" data-field="upper">
              <button type="button" class="inline-action" data-infinity="series-upper" title="设为无穷大">∞</button>
            </div>
          </div>
        </div>

        <div class="examples" data-example-mode="sum" ${isProduct ? "hidden" : ""}>
          <span class="examples-label">试一试</span>
          <button type="button" class="chip" data-example data-expr="1/k^2" data-lower="1" data-upper="oo">∑ 1/k²</button>
          <button type="button" class="chip" data-example data-expr="1/(k*(k+1))" data-lower="1" data-upper="oo">∑ 1/k(k+1)</button>
          <button type="button" class="chip" data-example data-expr="1/k!" data-lower="0" data-upper="oo">∑ 1/k!</button>
          <button type="button" class="chip" data-example data-expr="k" data-lower="1" data-upper="10">∑ k / 1..10</button>
        </div>
        <div class="examples" data-example-mode="product" ${isProduct ? "" : "hidden"}>
          <span class="examples-label">试一试</span>
          <button type="button" class="chip" data-example data-expr="1-1/k^2" data-lower="2" data-upper="oo">∏ (1−1/k²)</button>
          <button type="button" class="chip" data-example data-expr="1+1/k^2" data-lower="1" data-upper="oo">∏ (1+1/k²)</button>
          <button type="button" class="chip" data-example data-expr="k/(k+1)" data-lower="1" data-upper="10">∏ k/(k+1)</button>
          <button type="button" class="chip" data-example data-expr="1-1/k" data-lower="2" data-upper="oo">∏ (1−1/k)</button>
        </div>

        <button type="submit" class="calc-button" id="calc-button">
          <span class="button-label">${isProduct ? "计算连乘" : "计算求和"}</span>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5"/></svg>
          <kbd class="shortcut">Ctrl ↵</kbd>
        </button>
        <p class="form-hint">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="M8 7.2v3.4M8 5.2v.1"/></svg>
          下界与上界必须是整数；上界支持 oo。
        </p>
        <div class="form-footnote">无限项先尝试闭式求和 / 连乘；若无闭式，会用 800 项部分和判断数值收敛。</div>
      </form>`;
  }

  /* ------------------------------------------------------------------------
     Tool page
     ------------------------------------------------------------------------ */

  function formFor(tool) {
    if (tool.id === "limit") return limitForm(state.forms.limit);
    if (tool.id === "sequence") return sequenceForm(state.forms.sequence);
    if (tool.id === "integral") return integralForm(state.forms.integral);
    return seriesForm(state.forms.series);
  }

  function toolPage(tool) {
    return `
      <div class="page-shell">
        <section class="tool-page">
          <div class="breadcrumb">
            <a href="#/">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 3.5 6 8l4.5 4.5"/></svg>
              工具集
            </a>
            <span class="crumb-sep">/</span>
            <span class="crumb-current">${esc(tool.name)}</span>
          </div>
          <div class="tool-head">
            <div>
              <span class="eyebrow">${esc(tool.eyebrow)} / ${tool.index} · MATHEMATICAL ANALYSIS</span>
              <h1>${esc(tool.name)}</h1>
              <p>${esc(tool.intro)}</p>
            </div>
            <div class="tool-head-side">
              <span class="engine-chip">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 1.8 13 4.8v6L8 13.8 3 10.8v-6L8 1.8Z"/><path d="m5.8 8.1 1.5 1.5 3-3"/></svg>
                符号引擎 · 解析优先
              </span>
              <span class="count-pill">${esc(tool.badge)}</span>
            </div>
          </div>
          <div class="tool-layout">
            <section class="form-card">${formFor(tool)}</section>
            <section class="result-card" id="result-card" aria-live="polite" aria-busy="false">
              ${emptyResult(tool)}
            </section>
          </div>
        </section>
      </div>`;
  }

  function emptyResult(tool) {
    const glyph = tool.id === "limit" ? "lim" : tool.id === "sequence" ? "aₙ" : tool.id === "integral" ? "∫" : "Σ";
    return `
      <div class="result-empty">
        <div class="empty-orbit">
          <span class="empty-glyph">${glyph}</span>
          <span class="orbit-tag">${tool.index}</span>
        </div>
        <h3>等待一次计算</h3>
        <p>填写左侧条件并开始计算。解析结果会以 LaTeX 排版出现在这里，并附数值验证。</p>
        <div class="empty-features">
          <span>解析解</span>
          <span>单侧 / 敛散性</span>
          <span>数值交叉验证</span>
        </div>
      </div>`;
  }

  function showCachedResult(tool, mode) {
    const card = document.getElementById("result-card");
    if (!card) return;
    const key = resultKey(tool, mode);
    const data = state.results[key];
    if (data) {
      renderResult(data, key);
    } else {
      state.currentResult = null;
      card.innerHTML = emptyResult(tool);
      card.setAttribute("aria-busy", "false");
    }
  }

  function renderTool(tool, forcedMode = null) {
    if (!tool) {
      renderHome();
      return;
    }
    teardownDemoLab();
    if (forcedMode && tool.id === "integral") {
      state.forms.integral.mode = forcedMode;
    }
    document.title = `${tool.name} · 数学分析`;
    const key = resultKey(tool);
    state.currentResult = state.results[key] || null;
    app.innerHTML = toolPage(tool);
    bindToolForm(tool);
    if (state.results[key]) {
      renderResult(state.results[key], key);
    } else {
      renderAllMath(app);
    }
  }

  /* ------------------------------------------------------------------------
     Bind form
     ------------------------------------------------------------------------ */

  function bindToolForm(tool) {
    const form = document.getElementById("tool-form");
    if (!form) return;

    form.addEventListener("input", (event) => {
      const field = event.target.closest("[data-field]");
      if (!field) return;
      const key = field.dataset.field;
      const store = state.forms[tool.id];
      if (store && key in store) {
        store[key] = field.value;
      }
      if (key === "point" && tool.id === "limit") {
        updateDirectionAvailability();
      }
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      calculate(tool);
    });

    if (tool.id === "limit") {
      form.querySelectorAll("[data-direction]").forEach((button) => {
        button.addEventListener("click", () => {
          if (button.disabled) return;
          state.forms.limit.direction = button.dataset.direction;
          form.querySelectorAll("[data-direction]").forEach((item) => {
            item.classList.toggle("is-active", item === button);
          });
        });
      });
      updateDirectionAvailability();
    }

    if (tool.id === "sequence") {
      const syncDefinition = () => {
        const definition = state.forms.sequence.definition;
        form.querySelectorAll("#sequence-definition [data-definition]").forEach((item) => {
          item.classList.toggle("is-active", item.dataset.definition === definition);
        });
        form.querySelectorAll("[data-target-group]").forEach((group) => {
          group.classList.toggle("is-visible", group.dataset.targetGroup === definition);
        });
      };

      form.querySelectorAll("[data-mode]").forEach((button) => {
        button.addEventListener("click", () => {
          const mode = button.dataset.mode;
          state.forms.sequence.mode = mode;
          form.querySelectorAll("[data-mode]").forEach((item) => {
            item.classList.toggle("is-active", item.dataset.mode === mode);
          });
          form.querySelectorAll("[data-group]").forEach((group) => {
            group.classList.toggle("is-visible", group.dataset.group === mode);
          });
          form.querySelectorAll("[data-example-mode]").forEach((group) => {
            group.hidden = group.dataset.exampleMode !== mode;
          });
          const label = form.querySelector(".button-label");
          if (label) label.textContent = mode === "target" ? "计算极限式" : "计算数列极限";
          showCachedResult(tool, mode);
        });
      });

      form.querySelectorAll("#sequence-definition [data-definition]").forEach((button) => {
        button.addEventListener("click", () => {
          state.forms.sequence.definition = button.dataset.definition;
          syncDefinition();
        });
      });
      syncDefinition();
    }

    if (tool.id === "integral") {
      form.querySelectorAll("[data-mode]").forEach((button) => {
        button.addEventListener("click", () => {
          const mode = button.dataset.mode;
          state.forms.integral.mode = mode;
          form.querySelectorAll("[data-mode]").forEach((item) => {
            item.classList.toggle("is-active", item.dataset.mode === mode);
          });
          form.querySelectorAll("[data-group]").forEach((group) => {
            group.classList.toggle("is-visible", group.dataset.group === mode);
          });
          form.querySelectorAll("[data-example-mode]").forEach((group) => {
            group.hidden = group.dataset.exampleMode !== mode;
          });
          const label = form.querySelector(".button-label");
          if (label) label.textContent = mode === "definite" ? "计算定积分" : "计算不定积分";
          showCachedResult(tool, mode);
        });
      });
    }

    if (tool.id === "series") {
      form.querySelectorAll("[data-op]").forEach((button) => {
        button.addEventListener("click", () => {
          const op = button.dataset.op;
          state.forms.series.op = op;
          form.querySelectorAll("[data-op]").forEach((item) => {
            item.classList.toggle("is-active", item.dataset.op === op);
          });
          form.querySelectorAll("[data-example-mode]").forEach((group) => {
            group.hidden = group.dataset.exampleMode !== op;
          });
          const prefix = form.querySelector(".input-prefix");
          if (prefix) prefix.textContent = op === "product" ? "Π" : "Σ";
          const label = form.querySelector(".button-label");
          if (label) label.textContent = op === "product" ? "计算连乘" : "计算求和";
          showCachedResult(tool, op);
        });
      });
    }

    form.querySelectorAll("[data-example]").forEach((button) => {
      button.addEventListener("click", () => {
        const store = state.forms[tool.id];
        if (button.dataset.expr !== undefined) {
          store.expr = button.dataset.expr;
          const input = form.querySelector('[data-field="expr"]');
          if (input) input.value = store.expr;
        }
        if (button.dataset.point !== undefined) {
          store.point = button.dataset.point;
          const input = form.querySelector('[data-field="point"]');
          if (input) input.value = store.point;
        }
        if (button.dataset.direction !== undefined) {
          store.direction = button.dataset.direction;
          form.querySelectorAll("[data-direction]").forEach((item) => {
            item.classList.toggle("is-active", item.dataset.direction === store.direction);
          });
        }
        if (button.dataset.rhs !== undefined) {
          store.rhs = button.dataset.rhs;
          const input = form.querySelector('[data-field="rhs"]');
          if (input) input.value = store.rhs;
        }
        if (button.dataset.initial !== undefined) {
          store.initial = button.dataset.initial;
          const input = form.querySelector('[data-field="initial"]');
          if (input) input.value = store.initial;
        }
        if (button.dataset.targetDefinition !== undefined && tool.id === "sequence") {
          store.definition = button.dataset.targetDefinition;
          form.querySelectorAll("#sequence-definition [data-definition]").forEach((item) => {
            item.classList.toggle("is-active", item.dataset.definition === store.definition);
          });
          form.querySelectorAll("[data-target-group]").forEach((group) => {
            group.classList.toggle("is-visible", group.dataset.targetGroup === store.definition);
          });
        }
        if (button.dataset.targetExpr !== undefined && tool.id === "sequence") {
          store.targetExpr = button.dataset.targetExpr;
          const input = form.querySelector('[data-field="targetExpr"]');
          if (input) input.value = store.targetExpr;
        }
        if (button.dataset.targetRhs !== undefined && tool.id === "sequence") {
          store.targetRhs = button.dataset.targetRhs;
          const input = form.querySelector('[data-field="targetRhs"]');
          if (input) input.value = store.targetRhs;
        }
        if (button.dataset.targetInitial !== undefined && tool.id === "sequence") {
          store.targetInitial = button.dataset.targetInitial;
          const input = form.querySelector('[data-field="targetInitial"]');
          if (input) input.value = store.targetInitial;
        }
        if (button.dataset.target !== undefined && tool.id === "sequence") {
          store.target = button.dataset.target;
          const input = form.querySelector('[data-field="target"]');
          if (input) input.value = store.target;
        }
        if (button.dataset.lower !== undefined) {
          store.lower = button.dataset.lower;
          const input = form.querySelector('[data-field="lower"]');
          if (input) input.value = store.lower;
        }
        if (button.dataset.upper !== undefined) {
          store.upper = button.dataset.upper;
          const input = form.querySelector('[data-field="upper"]');
          if (input) input.value = store.upper;
        }
        if (tool.id === "limit") updateDirectionAvailability();
      });
    });

    form.querySelectorAll("[data-infinity]").forEach((button) => {
      button.addEventListener("click", () => {
        const target = document.getElementById(button.dataset.infinity);
        if (!target) return;
        target.value = "oo";
        const key = target.dataset.field;
        if (key) state.forms[tool.id][key] = "oo";
        target.focus();
      });
    });
  }

  function updateDirectionAvailability() {
    const form = document.getElementById("tool-form");
    if (!form || form.dataset.tool !== "limit") return;
    const point = state.forms.limit.point.toLowerCase().replace(/\s/g, "");
    const atInfinity = point.includes("oo") || point.includes("inf") || point.includes("∞");
    form.querySelectorAll("[data-direction]").forEach((button) => {
      const isBoth = button.dataset.direction === "both";
      button.disabled = atInfinity && !isBoth;
      button.setAttribute("aria-disabled", button.disabled ? "true" : "false");
      if (atInfinity && !isBoth) button.classList.remove("is-active");
    });
    if (atInfinity) {
      state.forms.limit.direction = "both";
      form.querySelector('[data-direction="both"]')?.classList.add("is-active");
    }
  }

  /* ------------------------------------------------------------------------
     Calculation
     ------------------------------------------------------------------------ */

  function buildPayload(tool) {
    const store = state.forms[tool.id];
    if (tool.id === "limit") {
      return {
        tool: "limit",
        expr: store.expr.trim(),
        point: store.point.trim() || "0",
        direction: store.direction,
      };
    }
    if (tool.id === "sequence") {
      if (store.mode === "target") {
        return {
          tool: "sequence",
          mode: "target",
          definition: store.definition,
          target: store.target.trim(),
          expr: store.targetExpr.trim(),
          rhs: store.targetRhs.trim(),
          initial: store.targetInitial.trim() || "1",
        };
      }
      if (store.mode === "recurrence") {
        return {
          tool: "sequence",
          mode: "recurrence",
          rhs: store.rhs.trim(),
          initial: store.initial.trim() || "1",
        };
      }
      return { tool: "sequence", mode: "explicit", expr: store.expr.trim() };
    }
    if (tool.id === "integral") {
      return {
        tool: "integral",
        kind: store.mode,
        expr: store.expr.trim(),
        lower: store.lower.trim() || "0",
        upper: store.upper.trim() || "1",
      };
    }
    return {
      tool: "series",
      op: store.op,
      expr: store.expr.trim(),
      lower: store.lower.trim() || "1",
      upper: store.upper.trim() || "oo",
    };
  }

  async function calculate(tool) {
    const calcButton = document.getElementById("calc-button");
    if (calcButton?.disabled) return;
    const payload = buildPayload(tool);
    let primary = payload.expr;
    if (tool.id === "sequence") {
      if (payload.mode === "recurrence") {
        primary = payload.rhs;
      } else if (payload.mode === "target") {
        if (!payload.target) {
          renderError("请先输入含 aₙ 的极限式子，例如 n*a^2。", tool);
          return;
        }
        primary = payload.definition === "explicit" ? payload.expr : payload.rhs;
      }
    }
    if (!primary) {
      renderError("请先输入表达式。", tool);
      return;
    }

    setLoading(tool);
    const started = performance.now();
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 45000);
    try {
      const response = await fetch(CALC_API + "/api/compute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      let data;
      try {
        data = await response.json();
      } catch (parseError) {
        throw new Error("计算服务返回了无法解析的响应。");
      }
      if (!response.ok || !data.ok) {
        throw new Error(data.error || "计算失败，请检查输入。");
      }
      data._elapsed = Math.max(1, Math.round(performance.now() - started));
      const key = resultKey(tool);
      state.results[key] = data;
      renderResult(data, key);
    } catch (error) {
      const message = error.name === "AbortError"
        ? "符号引擎耗时超过 45 秒，已停止等待。请尝试更简单的表达式，或检查输入是否会导致极慢的符号积分。"
        : error instanceof TypeError
          ? "无法连接到远端计算服务。请确认 server.py 正在运行，然后刷新页面重试。"
          : error.message || "计算过程中出现未知错误。";
      renderError(message, tool);
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function setLoading(tool) {
    const card = document.getElementById("result-card");
    if (!card) return;
    card.setAttribute("aria-busy", "true");
    card.innerHTML = `
      <div class="loading-state">
        <div class="loading-top">
          <span class="loading-spinner" aria-hidden="true"></span>
          <span class="loading-text">符号引擎正在推导 ${esc(tool.name)}…</span>
        </div>
        <div class="skeleton skeleton-sm"></div>
        <div class="skeleton skeleton-lg"></div>
        <div class="skeleton skeleton-wide"></div>
        <div class="skeleton-grid">
          <div class="skeleton"></div>
          <div class="skeleton"></div>
          <div class="skeleton"></div>
        </div>
        <div class="skeleton skeleton-sm" style="width:25%"></div>
        <div class="skeleton skeleton-wide" style="height:96px"></div>
        <div class="loading-steps">
          <span class="loading-step">解析表达式与定义域</span>
          <span class="loading-step">调用符号引擎</span>
          <span class="loading-step">化简并准备数值验证</span>
        </div>
      </div>`;
    const button = document.getElementById("calc-button");
    if (button) {
      button.disabled = true;
      button.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>正在计算…</span>`;
    }
  }

  function statusInfo(data) {
    const state = data.headline?.state;
    if (state === "finite" || state === "success") {
      return { label: "解析解", className: "is-success" };
    }
    if (state === "numeric") {
      return { label: "数值解", className: "is-numeric" };
    }
    if (state === "infinite" || state === "divergent") {
      return { label: "发散", className: "is-warning" };
    }
    if (state === "nonexistent" || state === "none") {
      return { label: "不存在", className: "is-none" };
    }
    if (state === "oscillate") {
      return { label: "振荡", className: "is-warning" };
    }
    if (data.status === "warning") {
      return { label: "需注意", className: "is-warning" };
    }
    return { label: "未确定", className: "is-none" };
  }

  function numericChip(headline) {
    if (!headline?.numeric) return "";
    const value = String(headline.numeric);
    if (value.includes("∞")) return `<span class="headline-numeric is-infinity">${esc(value)}</span>`;
    return `<span class="headline-numeric">${esc(value)}</span>`;
  }

  function renderPanel(panel, index) {
    if (!panel || !panel.kind) return "";
    const title = `
      <div class="panel-head">
        <span class="panel-title">${esc(panel.title || "")}</span>
        <span class="panel-index">${String(index + 1).padStart(2, "0")}</span>
      </div>`;

    if (panel.kind === "math") {
      return `
        <div class="panel">
          ${title}
          <div class="panel-math" data-tex="${esc(panel.latex || "")}" data-display="true"></div>
          ${panel.caption ? `<p class="panel-caption">${esc(panel.caption)}</p>` : ""}
        </div>`;
    }

    if (panel.kind === "pair") {
      return `
        <div class="panel">
          ${title}
          <div class="pair-grid">
            ${(panel.items || []).map((item) => `
              <div class="pair-card">
                <span class="pair-label">${esc(item.name || "")}</span>
                <div class="pair-math" data-tex="${esc(item.latex || "")}"></div>
                <div class="pair-foot">
                  <span class="pair-state">${esc(item.label || "")}</span>
                  <span class="pair-num">${item.numeric ? (String(item.numeric).includes("∞") ? esc(item.numeric) : "≈ " + esc(item.numeric)) : esc(item.state || "")}</span>
                </div>
              </div>`).join("")}
          </div>
        </div>`;
    }

    if (panel.kind === "table") {
      return `
        <div class="panel">
          ${title}
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr>${(panel.columns || []).map((column) => `<th>${esc(column)}</th>`).join("")}</tr></thead>
              <tbody>
                ${(panel.rows || []).map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}
              </tbody>
            </table>
          </div>
          ${panel.note ? `<p class="table-note">${esc(panel.note)}</p>` : ""}
        </div>`;
    }

    if (panel.kind === "plot" && panel.plot) {
      return `
        <div class="panel">
          ${title}
          ${renderChart(panel.plot)}
          ${panel.note ? `<p class="table-note">${esc(panel.note)}</p>` : ""}
        </div>`;
    }

    if (panel.kind === "epsilon") {
      return `
        <div class="panel">
          ${title}
          <div class="epsilon-lab" data-epsilon-panel="${esc(encodeURIComponent(JSON.stringify(panel.data || {})))}"></div>
          ${panel.note ? `<p class="table-note">${esc(panel.note)}</p>` : ""}
        </div>`;
    }

    if (panel.kind === "riemann") {
      return `
        <div class="panel">
          ${title}
          <div class="riemann-lab" data-riemann-panel="${esc(encodeURIComponent(JSON.stringify(panel.data || {})))}"></div>
          ${panel.note ? `<p class="table-note">${esc(panel.note)}</p>` : ""}
        </div>`;
    }

    if (panel.kind === "series_walk") {
      return `
        <div class="panel">
          ${title}
          <div class="series-walk" data-series-walk="${esc(encodeURIComponent(JSON.stringify(panel.data || {})))}"></div>
          ${panel.note ? `<p class="table-note">${esc(panel.note)}</p>` : ""}
        </div>`;
    }

    return "";
  }

  function decodePanelData(node, attribute) {
    try {
      return JSON.parse(decodeURIComponent(node.getAttribute(attribute) || ""));
    } catch (error) {
      return null;
    }
  }

  function interactiveNum(value, digits = 3) {
    if (!Number.isFinite(value)) return "—";
    return Number(value).toFixed(digits);
  }

  function initInteractivePanels(root) {
    root.querySelectorAll("[data-epsilon-panel]").forEach(initEpsilonPanel);
    root.querySelectorAll("[data-series-walk]").forEach(initSeriesWalk);
    root.querySelectorAll("[data-riemann-panel]").forEach(initRiemannPanel);
  }

  function initEpsilonPanel(node) {
    const data = decodePanelData(node, "data-epsilon-panel");
    if (!data || !Array.isArray(data.points) || data.points.length < 8) return;
    const isFunction = data.type === "function";
    const points = data.points.filter((point) => Array.isArray(point) && Number.isFinite(point[1]));
    if (!points.length) return;
    const limit = Number(data.limit);
    if (!Number.isFinite(limit)) return;
    const yValues = points.map((point) => point[1]);
    const ySpan = Math.max(...yValues) - Math.min(...yValues);
    const epsMax = Math.max(0.05, Math.min(4, ySpan * 0.42));
    const epsMin = Math.max(0.002, epsMax / 90);
    const epsStart = Math.max(epsMin, epsMax * 0.34);

    node.innerHTML = `
      <div class="epsilon-head">
        <span class="epsilon-badge">${isFunction ? "ε–δ" : "ε–N"}</span>
        <span class="epsilon-statement" data-epsilon-statement></span>
      </div>
      <div class="epsilon-chart" data-epsilon-chart></div>
      <div class="epsilon-controls">
        <label class="epsilon-slider">
          <span>ε</span>
          <input type="range" min="${epsMin}" max="${epsMax}" step="${(epsMax - epsMin) / 120}" value="${epsStart}" data-epsilon-range aria-label="调整 epsilon">
        </label>
        <div class="epsilon-metrics">
          <span>ε <b data-epsilon-value>—</b></span>
          <span>${isFunction ? "δ" : "N"} <b data-epsilon-cutoff>—</b></span>
        </div>
      </div>`;

    const chart = node.querySelector("[data-epsilon-chart]");
    const statement = node.querySelector("[data-epsilon-statement]");
    const range = node.querySelector("[data-epsilon-range]");
    const epsValue = node.querySelector("[data-epsilon-value]");
    const cutoffValue = node.querySelector("[data-epsilon-cutoff]");

    function render(eps) {
      if (!chart) return;
      const epsNumber = Number(eps);
      let cutoff = 0;
      let cutoffText = "0";
      let statementText = "";
      let chartSvg = "";
      if (isFunction) {
        const x0 = Number(data.x0);
        const side = data.direction || "both";
        const candidates = points
          .filter(([x]) => Math.abs(x - x0) > 1e-8)
          .filter(([x]) => side === "both" || (side === "left" ? x < x0 : x > x0))
          .map(([x, y]) => ({ x, y, distance: Math.abs(x - x0) }))
          .filter((point) => Math.abs(point.y - limit) >= epsNumber)
          .sort((a, b) => a.distance - b.distance);
        const maxDelta = Math.min(Number(data.radius) || 1.8, 1.7);
        const delta = candidates.length ? Math.max(1e-5, Math.min(maxDelta, candidates[0].distance * 0.82)) : maxDelta;
        cutoff = delta;
        cutoffText = interactiveNum(delta, 3);
        const xMin = Math.min(...points.map((point) => point[0]));
        const xMax = Math.max(...points.map((point) => point[0]));
        const yMinRaw = Math.min(...yValues, limit - epsNumber);
        const yMaxRaw = Math.max(...yValues, limit + epsNumber);
        const yPad = Math.max(0.02, (yMaxRaw - yMinRaw) * 0.1);
        const yMin = yMinRaw - yPad;
        const yMax = yMaxRaw + yPad;
        const w = 640;
        const h = 250;
        const margin = { top: 14, right: 18, bottom: 26, left: 44 };
        const plotW = w - margin.left - margin.right;
        const plotH = h - margin.top - margin.bottom;
        const xScale = (value) => margin.left + ((value - xMin) / (xMax - xMin || 1)) * plotW;
        const yScale = (value) => margin.top + plotH - ((value - yMin) / (yMax - yMin || 1)) * plotH;
        const curvePoints = points
          .filter(([x]) => !(side === "left" && x > x0) && !(side === "right" && x < x0))
          .sort((a, b) => a[0] - b[0]);
        const path = curvePoints
          .map(([x, y], index) => `${index === 0 ? "M" : "L"}${xScale(x).toFixed(2)},${yScale(y).toFixed(2)}`)
          .join(" ");
        const bandTop = yScale(limit + epsNumber);
        const bandBottom = yScale(limit - epsNumber);
        const leftX = side === "right" ? x0 : x0 - delta;
        const rightX = side === "left" ? x0 : x0 + delta;
        const grid = [0, 0.25, 0.5, 0.75, 1].map((fraction) => {
          const y = margin.top + plotH * fraction;
          const value = yMax - (yMax - yMin) * fraction;
          return `<line class="interactive-grid" x1="${margin.left}" y1="${y}" x2="${w - margin.right}" y2="${y}"></line><text class="interactive-label" x="${margin.left - 7}" y="${y + 3}" text-anchor="end">${esc(fmtAxis(value))}</text>`;
        }).join("");
        const xGrid = [0, 0.25, 0.5, 0.75, 1].map((fraction) => {
          const x = margin.left + plotW * fraction;
          const value = xMin + (xMax - xMin) * fraction;
          return `<line class="interactive-grid" x1="${x}" y1="${margin.top}" x2="${x}" y2="${margin.top + plotH}"></line><text class="interactive-label" x="${x}" y="${h - 9}" text-anchor="middle">${esc(fmtAxis(value))}</text>`;
        }).join("");
        chartSvg = `
          <svg class="interactive-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="epsilon delta 演示">
            ${grid}${xGrid}
            <rect class="epsilon-hband" x="${margin.left}" y="${bandTop.toFixed(2)}" width="${plotW}" height="${Math.max(0, bandBottom - bandTop).toFixed(2)}"></rect>
            <line class="epsilon-band-line" x1="${margin.left}" y1="${bandTop}" x2="${w - margin.right}" y2="${bandTop}"></line>
            <line class="epsilon-band-line" x1="${margin.left}" y1="${bandBottom}" x2="${w - margin.right}" y2="${bandBottom}"></line>
            <rect class="epsilon-vband" x="${Math.max(margin.left, xScale(leftX)).toFixed(2)}" y="${margin.top}" width="${Math.max(0, xScale(rightX) - xScale(leftX)).toFixed(2)}" height="${plotH}"></rect>
            <line class="epsilon-vline" x1="${xScale(x0)}" y1="${margin.top}" x2="${xScale(x0)}" y2="${margin.top + plotH}"></line>
            <path class="interactive-curve" d="${path}"></path>
            <circle class="interactive-point" cx="${xScale(x0)}" cy="${yScale(limit)}" r="4"></circle>
            <text class="interactive-label" x="${w - margin.right}" y="${bandTop - 5}" text-anchor="end">A + ε</text>
            <text class="interactive-label" x="${w - margin.right}" y="${bandBottom + 11}" text-anchor="end">A − ε</text>
            <text class="interactive-label" x="${w - margin.right}" y="${margin.top - 4}" text-anchor="end">x</text>
          </svg>`;
        statementText = side === "both"
          ? `当 0 &lt; |x − ${interactiveNum(x0, 3)}| &lt; δ 时，|f(x) − ${interactiveNum(limit, 4)}| &lt; ε`
          : side === "left"
            ? `当 x₀ − δ &lt; x &lt; x₀ 时，|f(x) − ${interactiveNum(limit, 4)}| &lt; ε`
            : `当 x₀ &lt; x &lt; x₀ + δ 时，|f(x) − ${interactiveNum(limit, 4)}| &lt; ε`;
      } else {
        const nMax = Number(data.nmax) || Math.max(...points.map((point) => point[0]));
        const violations = points
          .filter((point) => Math.abs(point[1] - limit) >= epsNumber)
          .map((point) => point[0]);
        const nCutoff = violations.length ? Math.max(...violations) : 0;
        cutoff = nCutoff;
        cutoffText = nCutoff >= nMax ? `≥ ${nMax}` : String(nCutoff);
        const yMinRaw = Math.min(...yValues, limit - epsNumber);
        const yMaxRaw = Math.max(...yValues, limit + epsNumber);
        const yPad = Math.max(0.01, (yMaxRaw - yMinRaw) * 0.1);
        const yMin = yMinRaw - yPad;
        const yMax = yMaxRaw + yPad;
        const w = 640;
        const h = 250;
        const margin = { top: 14, right: 18, bottom: 26, left: 44 };
        const plotW = w - margin.left - margin.right;
        const plotH = h - margin.top - margin.bottom;
        const xMax = nMax;
        const xScale = (value) => margin.left + ((value - 1) / Math.max(1, xMax - 1)) * plotW;
        const yScale = (value) => margin.top + plotH - ((value - yMin) / (yMax - yMin || 1)) * plotH;
        const bandTop = yScale(limit + epsNumber);
        const bandBottom = yScale(limit - epsNumber);
        const dots = points.map(([n, value]) => {
          const inside = n > nCutoff && Math.abs(value - limit) < epsNumber;
          return `<circle class="epsilon-seq-dot${inside ? " is-inside" : ""}" cx="${xScale(n)}" cy="${yScale(value)}" r="2.6"></circle>`;
        }).join("");
        const grid = [0, 0.25, 0.5, 0.75, 1].map((fraction) => {
          const y = margin.top + plotH * fraction;
          const value = yMax - (yMax - yMin) * fraction;
          return `<line class="interactive-grid" x1="${margin.left}" y1="${y}" x2="${w - margin.right}" y2="${y}"></line><text class="interactive-label" x="${margin.left - 7}" y="${y + 3}" text-anchor="end">${esc(fmtAxis(value))}</text>`;
        }).join("");
        const xGrid = [0, 0.25, 0.5, 0.75, 1].map((fraction) => {
          const x = margin.left + plotW * fraction;
          const value = 1 + (xMax - 1) * fraction;
          return `<line class="interactive-grid" x1="${x}" y1="${margin.top}" x2="${x}" y2="${margin.top + plotH}"></line><text class="interactive-label" x="${x}" y="${h - 9}" text-anchor="middle">${esc(fmtAxis(value))}</text>`;
        }).join("");
        chartSvg = `
          <svg class="interactive-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="epsilon N 演示">
            ${grid}${xGrid}
            <rect class="epsilon-hband" x="${margin.left}" y="${bandTop.toFixed(2)}" width="${plotW}" height="${Math.max(0, bandBottom - bandTop).toFixed(2)}"></rect>
            <line class="epsilon-band-line" x1="${margin.left}" y1="${bandTop}" x2="${w - margin.right}" y2="${bandTop}"></line>
            <line class="epsilon-band-line" x1="${margin.left}" y1="${bandBottom}" x2="${w - margin.right}" y2="${bandBottom}"></line>
            <rect class="epsilon-vband" x="${xScale(Math.max(1, nCutoff)).toFixed(2)}" y="${margin.top}" width="${Math.max(0, xScale(xMax) - xScale(Math.max(1, nCutoff))).toFixed(2)}" height="${plotH}"></rect>
            <line class="epsilon-vline" x1="${xScale(Math.max(1, nCutoff)).toFixed(2)}" y1="${margin.top}" x2="${xScale(Math.max(1, nCutoff)).toFixed(2)}" y2="${margin.top + plotH}"></line>
            ${dots}
            <text class="interactive-label" x="${w - margin.right}" y="${bandTop - 5}" text-anchor="end">L + ε</text>
            <text class="interactive-label" x="${w - margin.right}" y="${bandBottom + 11}" text-anchor="end">L − ε</text>
            <text class="interactive-label" x="${w - margin.right}" y="${margin.top - 4}" text-anchor="end">n</text>
          </svg>`;
        statementText = `当 n &gt; ${nCutoff} 时，|aₙ − ${interactiveNum(limit, 4)}| &lt; ε`;
      }
      chart.innerHTML = chartSvg;
      if (statement) statement.innerHTML = statementText;
      if (epsValue) epsValue.textContent = interactiveNum(epsNumber, 3);
      if (cutoffValue) cutoffValue.textContent = cutoffText;
    }

    range?.addEventListener("input", () => render(range.value));
    render(range?.value || epsStart);
  }

  function initSeriesWalk(node) {
    const data = decodePanelData(node, "data-series-walk");
    if (!data || !Array.isArray(data.points) || data.points.length < 2) return;
    const points = data.points.filter((point) => Array.isArray(point) && Number.isFinite(point[1]));
    if (!points.length) return;
    const values = points.map((point) => point[1]);
    const rawGuide = data.guide;
    const guide = rawGuide === null || rawGuide === undefined ? null : Number(rawGuide);
    const yMax = Math.max(0, ...values, guide !== null && Number.isFinite(guide) ? guide : -Infinity) * 1.12 || 1;
    const yMin = Math.min(0, ...values);
    const w = 640;
    const h = 250;
    const margin = { top: 16, right: 18, bottom: 28, left: 46 };
    const plotW = w - margin.left - margin.right;
    const plotH = h - margin.top - margin.bottom;
    const xMax = Math.max(...points.map((point) => point[0]));
    const yScale = (v) => margin.top + plotH - ((v - yMin) / (yMax - yMin || 1)) * plotH;
    const barWidth = Math.max(6, Math.min(22, plotW / points.length * 0.55));
    /* 柱子左右各留出半个柱宽 + 间距，避免第一根柱子压住纵轴刻度、最后一根越过右边界 */
    const barInset = barWidth / 2 + 6;
    const xScale = (n) => margin.left + barInset
      + ((n - 1) / Math.max(1, xMax - 1)) * (plotW - barInset * 2);
    const axisX = margin.left;
    const baseY = yScale(0);
    const grid = [0, 0.25, 0.5, 0.75, 1].map((fraction) => {
      const y = margin.top + plotH * fraction;
      const value = yMax - (yMax - yMin) * fraction;
      return `<line class="interactive-grid" x1="${margin.left}" y1="${y}" x2="${w - margin.right}" y2="${y}"></line><text class="interactive-label" x="${margin.left - 7}" y="${y + 3}" text-anchor="end">${esc(fmtAxis(value))}</text>`;
    }).join("");
    const bars = points.map(([n, value], index) => {
      const y = yScale(value);
      const bottom = yScale(0);
      const height = Math.max(1, Math.abs(bottom - y));
      return `<rect class="walk-bar" data-walk-bar="${index}" x="${(xScale(n) - barWidth / 2).toFixed(2)}" y="${Math.min(y, bottom).toFixed(2)}" width="${barWidth.toFixed(2)}" height="${height.toFixed(2)}" rx="2"></rect>`;
    }).join("");
    const guideLine = guide !== null && Number.isFinite(guide)
      ? `<line class="walk-guide" x1="${margin.left}" y1="${yScale(guide)}" x2="${w - margin.right}" y2="${yScale(guide)}"></line><text class="interactive-label" x="${w - margin.right}" y="${yScale(guide) - 5}" text-anchor="end">极限 ${interactiveNum(guide, 4)}</text>`
      : "";
    const ticks = points.filter((_, index) => index % Math.max(1, Math.floor(points.length / 5)) === 0 || index === points.length - 1);
    const xLabels = ticks.map(([n]) => `<text class="interactive-label" x="${xScale(n)}" y="${h - 9}" text-anchor="middle">${n}</text>`).join("");

    node.innerHTML = `
      <div class="walk-head">
        <span class="walk-title">${data.op === "product" ? "逐项连乘" : "逐项累加"}</span>
        <span class="walk-readout" data-walk-readout></span>
      </div>
      <div class="walk-chart">
        <svg class="interactive-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="逐项计算演示">
          ${grid}${xLabels}${guideLine}${bars}
          <line class="interactive-axis" x1="${axisX}" y1="${margin.top}" x2="${axisX}" y2="${baseY}"></line>
          <line class="interactive-axis" x1="${axisX}" y1="${baseY}" x2="${w - margin.right}" y2="${baseY}"></line>
          <text class="interactive-label" x="${w - margin.right}" y="${margin.top - 6}" text-anchor="end">n</text>
          <text class="interactive-label" x="${margin.left}" y="${margin.top - 6}">${esc(data.label || "Sₙ")}</text>
        </svg>
      </div>
      <div class="walk-controls">
        <button type="button" class="ghost-button" data-walk-replay>重播</button>
        <span>前 ${points.length} 项${data.total ? ` / 共 ${data.total} 项` : ""}</span>
      </div>`;

    const barsNodes = [...node.querySelectorAll("[data-walk-bar]")];
    const readout = node.querySelector("[data-walk-readout]");
    const replay = node.querySelector("[data-walk-replay]");
    let current = -1;
    let timer = 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function show(index) {
      current = index;
      barsNodes.forEach((bar, i) => bar.classList.toggle("is-on", i <= index));
      if (readout) {
        const point = points[Math.max(0, index)];
        readout.textContent = `n = ${point[0]} · ${data.label || "Sₙ"} = ${interactiveNum(point[1], 4)}`;
      }
    }

    function play() {
      window.clearInterval(timer);
      show(reduce ? points.length - 1 : 0);
      if (reduce) return;
      timer = window.setInterval(() => {
        if (!node.isConnected) {
          window.clearInterval(timer);
          return;
        }
        if (current >= points.length - 1) {
          window.clearInterval(timer);
          return;
        }
        show(current + 1);
      }, 260);
    }

    replay?.addEventListener("click", play);
    play();
  }

  function initRiemannPanel(node) {
    const data = decodePanelData(node, "data-riemann-panel");
    if (!data || !Array.isArray(data.steps) || !Array.isArray(data.curve)) return;
    const steps = data.steps;
    if (steps.length < 2) return;
    const w = 640;
    const h = 250;
    const margin = { top: 16, right: 18, bottom: 28, left: 46 };
    const plotW = w - margin.left - margin.right;
    const plotH = h - margin.top - margin.bottom;
    const a = Number(data.a);
    const b = Number(data.b);
    const yValues = data.curve.map((point) => point[1]);
    steps.forEach((step) => step.rects.forEach((rect) => yValues.push(rect[2])));
    const yMin = Math.min(0, ...yValues) - 0.1;
    const yMax = Math.max(0, ...yValues) + 0.1;
    const xScale = (x) => margin.left + ((x - a) / (b - a || 1)) * plotW;
    const yScale = (y) => margin.top + plotH - ((y - yMin) / (yMax - yMin || 1)) * plotH;
    const curvePath = data.curve
      .map(([x, y], index) => `${index === 0 ? "M" : "L"}${xScale(x).toFixed(2)},${yScale(y).toFixed(2)}`)
      .join("");
    const grid = [0, 0.25, 0.5, 0.75, 1].map((fraction) => {
      const y = margin.top + plotH * fraction;
      const value = yMax - (yMax - yMin) * fraction;
      return `<line class="interactive-grid" x1="${margin.left}" y1="${y}" x2="${w - margin.right}" y2="${y}"></line><text class="interactive-label" x="${margin.left - 7}" y="${y + 3}" text-anchor="end">${esc(fmtAxis(value))}</text>`;
    }).join("");
    const xGrid = [0, 0.25, 0.5, 0.75, 1].map((fraction) => {
      const x = margin.left + plotW * fraction;
      const value = a + (b - a) * fraction;
      return `<line class="interactive-grid" x1="${x}" y1="${margin.top}" x2="${x}" y2="${margin.top + plotH}"></line><text class="interactive-label" x="${x}" y="${h - 9}" text-anchor="middle">${esc(fmtAxis(value))}</text>`;
    }).join("");
    const exactValue = data.exact === null || data.exact === undefined ? NaN : Number(data.exact);
    const exact = Number.isFinite(exactValue) ? interactiveNum(exactValue, 4) : "—";

    node.innerHTML = `
      <div class="riemann-chart" data-riemann-chart></div>
      <div class="riemann-controls">
        <button type="button" class="ghost-button" data-riemann-toggle>暂停</button>
        <input type="range" min="0" max="${steps.length - 1}" step="1" value="0" data-riemann-range aria-label="矩形数量">
        <div class="riemann-metrics">
          <span>n <b data-riemann-n>1</b></span>
          <span>面积和 <b data-riemann-sum>—</b></span>
          <span>精确值 <b>${exact}</b></span>
        </div>
      </div>`;
    const chart = node.querySelector("[data-riemann-chart]");
    const toggle = node.querySelector("[data-riemann-toggle]");
    const range = node.querySelector("[data-riemann-range]");
    const nLabel = node.querySelector("[data-riemann-n]");
    const sumLabel = node.querySelector("[data-riemann-sum]");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let index = reduce ? steps.length - 1 : 0;
    let timer = 0;
    let playing = false;

    function render(stepIndex) {
      const step = steps[stepIndex];
      if (!step) return;
      index = stepIndex;
      if (range) range.value = String(stepIndex);
      if (nLabel) nLabel.textContent = String(step.n);
      if (sumLabel) sumLabel.textContent = interactiveNum(step.sum, 4);
      const rects = step.rects.map(([x0, x1, height]) => {
        const top = yScale(height);
        const bottom = yScale(0);
        const left = xScale(x0);
        const width = Math.max(1, xScale(x1) - left);
        const y = Math.min(top, bottom);
        const heightPx = Math.max(1, Math.abs(bottom - top));
        return `<rect class="riemann-rect" x="${left.toFixed(2)}" y="${y.toFixed(2)}" width="${width.toFixed(2)}" height="${heightPx.toFixed(2)}"></rect>`;
      }).join("");
      chart.innerHTML = `
        <svg class="interactive-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="矩形逼近积分">
          ${grid}${xGrid}
          ${rects}
          <path class="interactive-curve" d="${curvePath}"></path>
          <line class="interactive-zero" x1="${margin.left}" y1="${yScale(0)}" x2="${w - margin.right}" y2="${yScale(0)}"></line>
          <text class="interactive-label" x="${w - margin.right}" y="${margin.top - 4}" text-anchor="end">x</text>
        </svg>`;
    }

    function stop() {
      playing = false;
      window.clearInterval(timer);
      if (toggle) toggle.textContent = "播放";
    }

    function start() {
      if (reduce) {
        render(steps.length - 1);
        stop();
        return;
      }
      playing = true;
      if (toggle) toggle.textContent = "暂停";
      timer = window.setInterval(() => {
        if (!node.isConnected) {
          stop();
          return;
        }
        if (index >= steps.length - 1) {
          stop();
          return;
        }
        render(index + 1);
      }, 650);
    }

    toggle?.addEventListener("click", () => {
      if (playing) stop();
      else {
        if (index >= steps.length - 1) render(0);
        start();
      }
    });
    range?.addEventListener("input", () => {
      stop();
      render(Number(range.value));
    });
    render(index);
    if (!reduce) start();
  }

  function calculateButtonLabel(tool) {
    if (tool.id === "limit") return "计算极限";
    if (tool.id === "sequence") return state.forms.sequence.mode === "target" ? "计算极限式" : "计算数列极限";
    if (tool.id === "integral") return state.forms.integral.mode === "definite" ? "计算定积分" : "计算不定积分";
    return state.forms.series.op === "product" ? "计算连乘" : "计算求和";
  }

  function restoreCalculateButton(tool) {
    const button = document.getElementById("calc-button");
    if (!button) return;
    button.disabled = false;
    button.innerHTML = `<span class="button-label">${calculateButtonLabel(tool)}</span>
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5"/></svg>
      <kbd class="shortcut">Ctrl ↵</kbd>`;
  }

  function renderResult(data, toolId) {
    const card = document.getElementById("result-card");
    if (!card) return;
    state.currentResult = data;
    state.currentTool = toolId;
    card.setAttribute("aria-busy", "false");
    const activeTool = activeToolForRoute()?.tool || toolById(toolId);
    if (activeTool) restoreCalculateButton(activeTool);

    const status = statusInfo(data);
    const facts = (data.facts || []).map((fact, index) => `
      <div class="fact">
        <span class="fact-label">${esc(fact.label)}</span>
        <span class="fact-value${index === 0 ? " is-accent" : ""}">${esc(fact.value)}</span>
      </div>`).join("");
    const factsClass = (data.facts || []).length === 4 ? " facts is-four" : " facts";

    const panels = (data.panels || []).map(renderPanel).filter(Boolean).join("");

    const notes = (data.notes || []).length ? `
      <div class="notes">
        <span class="notes-label">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="5.6"/><path d="M8 7v3.8M8 5.1v.1"/></svg>
          分析注记
        </span>
        ${data.notes.map((note) => `<p>${esc(note)}</p>`).join("")}
      </div>` : "";

    const elapsed = data._elapsed ? ` · ${data._elapsed} ms` : "";

    card.innerHTML = `
      <div class="result-content">
        <div class="result-top">
          <div class="result-top-left">
            <span class="result-eyebrow">${esc(data.eyebrow || "RESULT")}</span>
            <span class="status-pill ${status.className}">${status.label}</span>
          </div>
          <div class="result-actions">
            <button type="button" class="ghost-button" data-copy="latex" title="复制完整 LaTeX">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5.2" y="5.2" width="7" height="7" rx="1.4"/><path d="M10.8 3.8H4.4A1.4 1.4 0 0 0 3 5.2v6.4"/></svg>
              复制 LaTeX
            </button>
          </div>
        </div>

        <div class="result-inner">
          <div class="result-input">
            <span class="result-input-label">INPUT</span>
            ${data.input?.latex
              ? `<span data-tex="${esc(data.input.latex)}"></span>`
              : `<span class="result-input-empty">${esc(data.input?.text || "")}</span>`}
          </div>

          <div class="result-headline">
            <span class="headline-label">${esc(data.headline?.label || "结果")}</span>
            <div class="headline-main">
              <div class="headline-math" data-tex="${esc(data.headline?.latex || "")}" data-display="true"></div>
              ${numericChip(data.headline)}
            </div>
          </div>

          <div class="${factsClass}">${facts}</div>
        </div>

        <div class="panels">${panels}</div>
        ${notes}

        <div class="result-foot">
          <span class="result-foot-left">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M8 1.8 13 4.8v6L8 13.8 3 10.8v-6L8 1.8Z"/><path d="m5.8 8.1 1.5 1.5 3-3"/></svg>
            SymPy 符号引擎 · 远端计算${elapsed}
          </span>
          <code>${esc(data.input?.text || "SymPy")}</code>
        </div>
      </div>`;

    renderAllMath(card);
    initInteractivePanels(card);
  }

  function renderError(message, tool) {
    const card = document.getElementById("result-card");
    if (!card) return;
    card.setAttribute("aria-busy", "false");
    restoreCalculateButton(tool);
    card.innerHTML = `
      <div class="error-state">
        <div class="error-mark">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 8v5M12 16.5v.1"/><path d="M10.3 3.7 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 3.7a2 2 0 0 0-3.4 0Z"/></svg>
        </div>
        <h3>这次没有算出来</h3>
        <p class="error-message">${esc(message)}</p>
        <div class="error-tips">
          <strong>可以检查</strong>
          表达式是否完整、括号是否配对；函数名写成 <code>sin(x)</code>、<code>ln(x)</code>、<code>sqrt(x)</code>；变量为 <code>x</code>、<code>n</code> 或 <code>k</code>；无穷用 <code>oo</code> 表示。
        </div>
      </div>`;
  }

  /* ------------------------------------------------------------------------
     Chart
     ------------------------------------------------------------------------ */

  let chartCounter = 0;

  function renderChart(plot) {
    const rawPoints = (plot.points || []).filter(
      (point) => Array.isArray(point) && point.length >= 2 && Number.isFinite(point[0]) && Number.isFinite(point[1])
    );
    if (rawPoints.length < 2) {
      return `<div class="chart-shell"><p class="table-note">样本点不足，暂不绘制图像。</p></div>`;
    }

    const id = `chart-${++chartCounter}`;
    const width = 640;
    const height = 236;
    const margin = { top: 16, right: 16, bottom: 28, left: 44 };
    const plotW = width - margin.left - margin.right;
    const plotH = height - margin.top - margin.bottom;

    let xs = rawPoints.map((point) => point[0]);
    let xMin = Math.min(...xs);
    let xMax = Math.max(...xs);
    if (Array.isArray(plot.domain) && plot.domain.length === 2 && plot.domain.every(Number.isFinite)) {
      xMin = Math.min(xMin, plot.domain[0]);
      xMax = Math.max(xMax, plot.domain[1]);
    }
    if (plot.marker && Number.isFinite(plot.marker[0])) {
      xMin = Math.min(xMin, plot.marker[0]);
      xMax = Math.max(xMax, plot.marker[0]);
    }
    if (xMin === xMax) {
      xMin -= 1;
      xMax += 1;
    }
    const discrete = plot.kind === "sequence" || plot.kind === "series";
    if (discrete) {
      xMin = Math.min(...xs);
      xMax = Math.max(...xs);
    }
    const xPad = discrete ? 0 : (xMax - xMin) * 0.035;
    xMin -= xPad;
    xMax += xPad;

    const ys = rawPoints.map((point) => point[1]).sort((a, b) => a - b);
    let yMin = quantile(ys, 0.02);
    let yMax = quantile(ys, 0.98);
    if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
      yMin = ys[0];
      yMax = ys[ys.length - 1];
    }
    if (yMin === yMax) {
      const delta = Math.abs(yMin) || 1;
      yMin -= delta;
      yMax += delta;
    }
    if (plot.kind === "area") {
      yMin = Math.min(yMin, 0);
      yMax = Math.max(yMax, 0);
    }
    const guideValue = plot.guide && Number.isFinite(plot.guide.value) ? plot.guide.value : null;
    if (guideValue !== null) {
      yMin = Math.min(yMin, guideValue);
      yMax = Math.max(yMax, guideValue);
    }
    const yPad = (yMax - yMin) * 0.14;
    yMin -= yPad;
    yMax += yPad;

    const xScale = (value) => margin.left + ((value - xMin) / (xMax - xMin)) * plotW;
    const yScale = (value) => margin.top + plotH - ((value - yMin) / (yMax - yMin)) * plotH;
    const baseline = clamp(yScale(0), margin.top, margin.top + plotH);

    const linePath = rawPoints
      .map((point, index) => `${index === 0 ? "M" : "L"}${xScale(point[0]).toFixed(2)},${yScale(point[1]).toFixed(2)}`)
      .join(" ");

    const areaPath = plot.kind === "area"
      ? `M${xScale(rawPoints[0][0]).toFixed(2)},${baseline.toFixed(2)} ` +
        rawPoints.map((point) => `L${xScale(point[0]).toFixed(2)},${yScale(point[1]).toFixed(2)}`).join(" ") +
        ` L${xScale(rawPoints[rawPoints.length - 1][0]).toFixed(2)},${baseline.toFixed(2)} Z`
      : "";

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((fraction) => {
      const y = margin.top + plotH * fraction;
      const value = yMax - (yMax - yMin) * fraction;
      return `
        <line class="grid-line" x1="${margin.left}" y1="${y.toFixed(2)}" x2="${width - margin.right}" y2="${y.toFixed(2)}"></line>
        <text x="${margin.left - 8}" y="${(y + 3).toFixed(2)}" text-anchor="end">${esc(fmtAxis(value))}</text>`;
    }).join("");

    const xTicks = [0, 0.25, 0.5, 0.75, 1].map((fraction) => {
      const x = margin.left + plotW * fraction;
      const value = xMin + (xMax - xMin) * fraction;
      return `
        <line class="grid-line" x1="${x.toFixed(2)}" y1="${margin.top}" x2="${x.toFixed(2)}" y2="${margin.top + plotH}"></line>
        <text x="${x.toFixed(2)}" y="${height - 8}" text-anchor="middle">${esc(fmtAxis(value))}</text>`;
    }).join("");

    const guide = guideValue !== null
      ? `<line class="chart-guide-line" x1="${margin.left}" y1="${yScale(guideValue).toFixed(2)}" x2="${width - margin.right}" y2="${yScale(guideValue).toFixed(2)}"></line>
         <text class="chart-guide-label" x="${width - margin.right}" y="${(yScale(guideValue) - 5).toFixed(2)}" text-anchor="end">${esc(plot.guide.label || "极限")} ${esc(fmtAxis(guideValue))}</text>`
      : "";

    const dots = plot.kind === "sequence"
      ? rawPoints.slice(0, 120).map((point, index) => `<circle class="seq-dot chart-dot-in" style="--dot-i:${index}" cx="${xScale(point[0]).toFixed(2)}" cy="${yScale(point[1]).toFixed(2)}" r="2.4"></circle>`).join("")
      : "";

    const marker = plot.marker && Number.isFinite(plot.marker[0])
      ? `<line class="marker-line" x1="${xScale(plot.marker[0]).toFixed(2)}" y1="${margin.top}" x2="${xScale(plot.marker[0]).toFixed(2)}" y2="${margin.top + plotH}"></line>
         <circle class="marker-dot chart-dot-in" style="--dot-i:0" cx="${xScale(plot.marker[0]).toFixed(2)}" cy="${margin.top + 5}" r="2.6"></circle>
         <text x="${(xScale(plot.marker[0]) + 4).toFixed(2)}" y="${margin.top + 9}" fill="#b47a1d">x₀</text>`
      : "";

    return `
      <div class="chart-shell">
        <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(plot.title || "函数图像")}">
          <defs>
            <linearGradient id="${id}-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#4b82ff" stop-opacity="0.24"></stop>
              <stop offset="100%" stop-color="#4b82ff" stop-opacity="0.02"></stop>
            </linearGradient>
            <clipPath id="${id}-clip">
              <rect x="${margin.left}" y="${margin.top}" width="${plotW}" height="${plotH}"></rect>
            </clipPath>
          </defs>
          <g>${gridLines}${xTicks}</g>
          ${guide}
          <line class="axis-line" x1="${margin.left}" y1="${margin.top + plotH}" x2="${width - margin.right}" y2="${margin.top + plotH}"></line>
          <g clip-path="url(#${id}-clip)">
            ${plot.kind === "area" ? `<path class="chart-area-in" d="${areaPath}" fill="url(#${id}-fill)"></path><line class="area-zero" x1="${margin.left}" y1="${baseline.toFixed(2)}" x2="${width - margin.right}" y2="${baseline.toFixed(2)}"></line>` : ""}
            <path class="${plot.kind === "sequence" ? "seq-line" : "curve-line chart-draw"}" ${plot.kind === "sequence" ? "" : 'pathLength="1"'} d="${linePath}" fill="none"></path>
            ${dots}
            ${marker}
          </g>
        </svg>
        <div class="chart-legend">
          <span>${esc(plot.xLabel || "x")} →</span>
          <span>↑ ${esc(plot.yLabel || "y")}</span>
        </div>
      </div>`;
  }

  /* ------------------------------------------------------------------------
     Global events and routing
     ------------------------------------------------------------------------ */

  document.addEventListener("click", (event) => {
    const demoButton = event.target.closest("[data-open-demo]");
    if (demoButton) {
      event.preventDefault();
      if (activeToolForRoute()) {
        pendingDemoScroll = true;
        window.location.hash = "#/";
      } else {
        scrollToDemo();
      }
      return;
    }

    const aboutButton = event.target.closest("[data-open-about]");
    if (aboutButton) {
      event.preventDefault();
      if (typeof aboutDialog.showModal === "function") {
        aboutDialog.showModal();
      } else {
        aboutDialog.setAttribute("open", "");
      }
      return;
    }

    const closeButton = event.target.closest("[data-close-about]");
    if (closeButton) {
      event.preventDefault();
      aboutDialog.close?.();
      aboutDialog.removeAttribute("open");
      return;
    }

    if (event.target === aboutDialog) {
      aboutDialog.close?.();
      aboutDialog.removeAttribute("open");
      return;
    }

    const copyButton = event.target.closest("[data-copy]");
    if (copyButton && state.currentResult) {
      event.preventDefault();
      const data = state.currentResult;
      const text = `${data.input?.latex || ""} = ${data.headline?.latex || ""}`;
      copyText(text);
    }
  });

  document.addEventListener("keydown", (event) => {
    const modifier = event.ctrlKey || event.metaKey;
    if (modifier && event.key === "Enter") {
      const form = document.getElementById("tool-form");
      if (form) {
        event.preventDefault();
        form.requestSubmit();
      }
    }
    if (event.key === "Escape" && aboutDialog?.open) {
      aboutDialog.close();
    }
  });

  window.addEventListener("hashchange", route);

  async function checkEngine() {
    const label = document.getElementById("engine-label");
    try {
      const response = await fetch(CALC_API + "/api/health", { cache: "no-store" });
      const data = await response.json();
      if (data.ok && label) {
        label.textContent = `SymPy ${data.version}`;
        label.parentElement?.setAttribute("title", `SymPy ${data.version} · Python ${data.python} · 远端计算`);
      }
    } catch (error) {
      if (label) {
        label.textContent = "引擎未连接";
        label.parentElement?.classList.add("is-offline");
      }
    }
  }

  function route() {
    const active = activeToolForRoute();
    if (active) {
      renderTool(active.tool, active.mode);
    } else {
      renderHome();
    }
    if (pendingDemoScroll) {
      pendingDemoScroll = false;
      window.setTimeout(scrollToDemo, 80);
    } else {
      window.scrollTo(0, 0);
    }
  }

  route();
  checkEngine();
})();
