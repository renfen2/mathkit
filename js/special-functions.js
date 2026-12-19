/* =========================================================
   special-functions.js —— 非基本函数知识卡片
   ---------------------------------------------------------
   - detect(text)：从 LaTeX / 普通表达式中识别常见特殊函数
   - attachMath(root)：扫描 [data-tex] 数学节点，在所在结果卡片下方加按钮
   - attachText(root, text)：从普通文本识别并追加按钮
   - 点击按钮打开知识卡片
   ========================================================= */
(function (root) {
  'use strict';

  const FUNCTIONS = [
    {
      id: 'erf',
      name: 'erf',
      zh: '误差函数',
      patterns: [/\\operatorname\{erf\}/, /\\mathrm\{erf\}/, /\berf\s*\(/],
      definition: 'erf(x) = <span class="sf-frac"><span class="sf-frac-top">2</span><span class="sf-frac-bottom">√π</span></span> ∫<sub>0</sub><sup>x</sup> e<sup>−t²</sup> dt',
      why: 'e<sup>−x²</sup> 的原函数不能由普通初等函数表示，因此用误差函数来表示。它常用于正态分布、热传导和概率问题。',
      properties: [
        'erf(0) = 0，erf(−x) = −erf(x)',
        'x → +∞ 时 erf(x) → 1，x → −∞ 时 erf(x) → −1',
        '(d/dx) erf(x) = 2/√π · e<sup>−x²</sup>',
      ],
      relation: '标准正态分布的分布函数：P(X ≤ x) = 1/2 · (1 + erf(x/√2))。',
    },
    {
      id: 'erfc',
      name: 'erfc',
      zh: '互补误差函数',
      patterns: [/\\operatorname\{erfc\}/, /\\mathrm\{erfc\}/, /\berfc\s*\(/],
      definition: 'erfc(x) = 1 − erf(x)',
      why: '它是 erf 的互补形式，常用于计算尾部概率和数值稳定性更好的积分。',
      properties: [
        'erfc(x) = 1 − erf(x)',
        'erfc(0) = 1，x → +∞ 时 erfc(x) → 0',
        '(d/dx) erfc(x) = −2/√π · e<sup>−x²</sup>',
      ],
    },
    {
      id: 'erfi',
      name: 'erfi',
      zh: '虚误差函数',
      patterns: [/\\operatorname\{erfi\}/, /\\mathrm\{erfi\}/, /\berfi\s*\(/],
      definition: 'erfi(x) = <span class="sf-frac"><span class="sf-frac-top">2</span><span class="sf-frac-bottom">√π</span></span> ∫<sub>0</sub><sup>x</sup> e<sup>t²</sup> dt',
      why: 'e<sup>t²</sup> 的积分可以借助虚误差函数表示；它和 erf(ix) 有关。',
      properties: [
        'erfi(x) = −i · erf(ix)',
        'erfi(0) = 0，erfi 是奇函数',
        '(d/dx) erfi(x) = 2/√π · e<sup>x²</sup>',
      ],
    },
    {
      id: 'Ei',
      name: 'Ei',
      zh: '指数积分',
      patterns: [/\\operatorname\{Ei\}/, /\\mathrm\{Ei\}/, /\bEi\s*\(/],
      definition: 'Ei(x) = −PV ∫<sub>−x</sub><sup>∞</sup> e<sup>−t</sup>/t dt（x ≠ 0）',
      why: '指数积分在 1/ln x、1/e<sup>x</sup> 等积分和特殊极限中出现。',
      properties: [
        'Ei(x) 在 x = 0 有奇点',
        'x > 0 时 Ei(x) 与 li(e<sup>x</sup>) 相关',
        'x → 0<sup>+</sup> 时 Ei(x) → −∞',
      ],
    },
    {
      id: 'li',
      name: 'li',
      zh: '对数积分',
      patterns: [/\\operatorname\{li\}/, /\\mathrm\{li\}/, /\bli\s*\(/],
      definition: 'li(x) = PV ∫<sub>0</sub><sup>x</sup> <span class="sf-frac"><span class="sf-frac-top">1</span><span class="sf-frac-bottom">ln t</span></span> dt',
      why: '对数积分与素数计数、素数定理有关，也常写成 Ei(ln x)。',
      properties: [
        'li(x) = Ei(ln x)（x > 1）',
        'li(x) 在 x = 1 有奇点',
        'x → +∞ 时 li(x) ~ x/ln x',
      ],
    },
    {
      id: 'Si',
      name: 'Si',
      zh: '正弦积分',
      patterns: [/\\operatorname\{Si\}/, /\\mathrm\{Si\}/, /\bSi\s*\(/],
      definition: 'Si(x) = ∫<sub>0</sub><sup>x</sup> (sin t / t) dt',
      why: 'sin t/t 的原函数没有初等表达式，所以用正弦积分表示。',
      properties: [
        'Si(0) = 0，Si 是奇函数',
        'x → +∞ 时 Si(x) → π/2',
        '(d/dx) Si(x) = sin x / x',
      ],
    },
    {
      id: 'Ci',
      name: 'Ci',
      zh: '余弦积分',
      patterns: [/\\operatorname\{Ci\}/, /\\mathrm\{Ci\}/, /\bCi\s*\(/],
      definition: 'Ci(x) = −∫<sub>x</sub><sup>∞</sup> (cos t / t) dt（通常取 x > 0）',
      why: 'cos t/t 的原函数也与特殊函数有关，余弦积分是其中常见的形式。',
      properties: [
        '(d/dx) Ci(x) = cos x / x',
        'x → 0<sup>+</sup> 时 Ci(x) 有对数奇点',
        '常与 Si(x) 成对出现',
      ],
    },
    {
      id: 'Shi',
      name: 'Shi',
      zh: '双曲正弦积分',
      patterns: [/\\operatorname\{Shi\}/, /\\mathrm\{Shi\}/, /\bShi\s*\(/],
      definition: 'Shi(x) = ∫<sub>0</sub><sup>x</sup> (sinh t / t) dt',
      why: 'sinh t/t 的原函数可以用双曲正弦积分表示。',
      properties: [
        'Shi(0) = 0，Shi 是奇函数',
        '(d/dx) Shi(x) = sinh x / x',
      ],
    },
    {
      id: 'Chi',
      name: 'Chi',
      zh: '双曲余弦积分',
      patterns: [/\\operatorname\{Chi\}/, /\\mathrm\{Chi\}/, /\bChi\s*\(/],
      definition: 'Chi(x) = γ + ln x + ∫<sub>0</sub><sup>x</sup> ((cosh t − 1)/t) dt（x > 0）',
      why: 'cosh t/t 的积分与双曲余弦积分有关，其中 γ 是欧拉常数。',
      properties: [
        '(d/dx) Chi(x) = cosh x / x',
        'x → 0<sup>+</sup> 时 Chi(x) 有对数奇点',
      ],
    },
    {
      id: 'Gamma',
      name: 'Γ',
      zh: '伽马函数',
      patterns: [/\\Gamma(?![A-Za-z])/, /\\operatorname\{Gamma\}/, /\bgamma\s*\(/],
      definition: 'Γ(z) = ∫<sub>0</sub><sup>∞</sup> t<sup>z−1</sup> e<sup>−t</sup> dt（Re z > 0）',
      why: '伽马函数是阶乘的连续推广；Gamma(n+1)=n!，也在许多积分和概率分布中出现。',
      properties: [
        'Γ(n + 1) = n!（n 为非负整数）',
        'Γ(1/2) = √π',
        'Γ(z + 1) = z Γ(z)',
      ],
    },
    {
      id: 'zeta',
      name: 'ζ',
      zh: '黎曼 zeta 函数',
      patterns: [/\\zeta(?![A-Za-z])/, /\\operatorname\{zeta\}/, /\bzeta\s*\(/],
      definition: 'ζ(s) = ∑<sub>n=1</sub><sup>∞</sup> 1/n<sup>s</sup>（Re s > 1，之后解析延拓）',
      why: '黎曼 zeta 函数出现在级数求和、数论和解析延拓问题中。',
      properties: [
        'ζ(2) = π²/6，ζ(4) = π⁴/90',
        'ζ(1) 发散，s = 1 是一阶极点',
        '通过解析延拓可以定义到 s ≠ 1 的复数区域',
      ],
    },
    {
      id: 'W',
      name: 'W',
      zh: 'Lambert W 函数',
      patterns: [/\\operatorname\{W\}/, /\\mathrm\{W\}/, /\bLambertW\s*\(/, /\bW\s*\(/],
      definition: 'W(x) 是方程 w·e<sup>w</sup> = x 的解',
      why: '当方程同时含有未知数和它的指数时，常需要 Lambert W 表示其解。',
      properties: [
        'W(x)·e<sup>W(x)</sup> = x',
        'x = 0 时 W(0) = 0',
        'x < 0 时还要区分不同的实分支',
      ],
    },
  ];

  const BY_ID = new Map(FUNCTIONS.map((fn) => [fn.id, fn]));
  let overlay = null;
  let bodyEl = null;
  let closeBtn = null;
  let lastFocus = null;

  function detect(text) {
    const raw = String(text == null ? '' : text);
    if (!raw) return [];
    const normalized = raw
      .replace(/<[^>]*>/g, ' ')
      .replace(/\\operatorname\{([^}]+)\}/g, ' $1 ')
      .replace(/\\mathrm\{([^}]+)\}/g, ' $1 ');
    return FUNCTIONS.filter((fn) => fn.patterns.some((re) => re.test(raw) || re.test(normalized)));
  }

  function makeRow(functions) {
    const row = document.createElement('div');
    row.className = 'sf-row';
    functions.forEach((fn) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sf-trigger';
      btn.dataset.sfId = fn.id;
      btn.setAttribute('aria-label', `${fn.name} ${fn.zh} 知识卡片`);
      btn.innerHTML = `<span class="sf-trigger-icon" aria-hidden="true">ƒ</span><span>${fn.name}</span><span class="sf-trigger-info" aria-hidden="true">ⓘ</span>`;
      row.appendChild(btn);
    });
    return row;
  }

  function ensureModal() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.className = 'sf-overlay';
    overlay.id = 'sfOverlay';
    overlay.hidden = true;

    const panel = document.createElement('section');
    panel.className = 'sf-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');

    const head = document.createElement('div');
    head.className = 'sf-head';
    const titleBox = document.createElement('div');
    titleBox.className = 'sf-head-main';
    const badge = document.createElement('span');
    badge.className = 'sf-badge';
    badge.textContent = 'ƒ';
    const titleText = document.createElement('div');
    titleText.className = 'sf-title-text';
    titleText.innerHTML = '<strong class="sf-title-name"></strong><span class="sf-title-zh"></span>';
    titleBox.appendChild(badge);
    titleBox.appendChild(titleText);

    closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sf-close';
    closeBtn.textContent = '关闭';
    head.appendChild(titleBox);
    head.appendChild(closeBtn);

    bodyEl = document.createElement('div');
    bodyEl.className = 'sf-body';

    panel.appendChild(head);
    panel.appendChild(bodyEl);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) close();
    });
    document.addEventListener('keydown', (event) => {
      if (!overlay.hidden && event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    });
  }

  function close() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    document.body.classList.remove('sf-modal-open');
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    lastFocus = null;
  }

  function open(id) {
    const fn = BY_ID.get(id);
    if (!fn) return;
    ensureModal();
    lastFocus = document.activeElement;
    bodyEl.innerHTML = '';
    const titleName = overlay.querySelector('.sf-title-name');
    const titleZh = overlay.querySelector('.sf-title-zh');
    titleName.textContent = fn.name;
    titleZh.textContent = fn.zh;
    const section = (heading, html) => {
      if (!html) return '';
      return `<section class="sf-section"><h4>${heading}</h4>${html}</section>`;
    };
    const props = fn.properties && fn.properties.length
      ? `<ul class="sf-properties">${fn.properties.map((item) => `<li>${item}</li>`).join('')}</ul>`
      : '';
    bodyEl.innerHTML = [
      section('定义', `<div class="sf-formula">${fn.definition || ''}</div>`),
      section('为什么会出现', `<p>${fn.why || ''}</p>`),
      section('基本性质', props),
      section('与其他函数的关系', fn.relation ? `<p>${fn.relation}</p>` : ''),
    ].join('');
    overlay.hidden = false;
    document.body.classList.add('sf-modal-open');
    if (closeBtn) closeBtn.focus();
  }

  function attachMath(root) {
    if (!root) return;
    root.querySelectorAll('.sf-row').forEach((row) => row.remove());
    const grouped = new Map();
    root.querySelectorAll('[data-tex]').forEach((node) => {
      if (node.closest('.result-input')) return;
      const functions = detect(node.getAttribute('data-tex') || node.textContent || '');
      if (!functions.length) return;
      const target = node.closest('.panel, .pair-card, .result-headline') || node.parentElement;
      if (!target) return;
      if (!grouped.has(target)) grouped.set(target, new Map());
      const map = grouped.get(target);
      functions.forEach((fn) => map.set(fn.id, fn));
    });
    grouped.forEach((map, target) => {
      target.appendChild(makeRow(Array.from(map.values())));
    });
  }

  function attachText(root, text) {
    if (!root) return;
    root.querySelectorAll('.sf-row').forEach((row) => row.remove());
    const functions = detect(text != null ? text : root.textContent || '');
    if (functions.length) root.appendChild(makeRow(functions));
  }

  function init() {
    document.addEventListener('click', (event) => {
      const target = event.target;
      const btn = target && target.closest ? target.closest('.sf-trigger') : null;
      if (!btn) return;
      event.preventDefault();
      event.stopPropagation();
      open(btn.dataset.sfId);
    });
  }

  root.SpecialFunctions = {
    detect,
    attachMath,
    attachText,
    open,
    functions: FUNCTIONS,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
