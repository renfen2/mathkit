/**
 * tours.js —— 各页面的新手引导步骤（纯数据）
 *
 * onboarding.js 会按 <body data-tour-page="..."> 自动取对应步骤。
 * step.before：讲解前先准备页面状态（例如先点示例、先求导）。
 */
(function () {
  'use strict';

  function clickIf(selector) {
    var node = document.querySelector(selector);
    if (node) node.click();
  }

  function prepareLinear() {
    var panel = document.getElementById('result-panel');
    if (panel && panel.hidden) clickIf('[data-example="unique"]');
  }

  function prepareSet() {
    var results = document.getElementById('set-results');
    if (results && results.hidden) {
      clickIf('#example-set-button');
      clickIf('#parse-set-button');
    }
  }

  function showVennIntersection() {
    prepareSet();
    clickIf('.set-op-card[data-operation="intersection"]');
  }

  function prepareDerivative() {
    var panel = document.getElementById('derivative-plot-panel');
    if (panel && !panel.hidden) return;
    var input = document.getElementById('function-input');
    if (!input) return;
    if (!input.value.trim()) clickIf('#example-derivative-button');
    else clickIf('#derive-button');
  }

  function portalShowTools() {
    if (window.HA && HA.UI && HA.UI.PortalTabs) HA.UI.PortalTabs.show('tools');
  }

  function portalShowDemos() {
    if (window.HA && HA.UI && HA.UI.PortalTabs) HA.UI.PortalTabs.show('demos');
  }

  window.TOURS = {
    portal: [
      { welcome: true, title: '欢迎来到数学工具箱', body: '这里把线性方程组、矩阵计算、集合、导数、极限、积分与求和连乘七个工具放在一个入口。花 30 秒带你熟悉一下。' },
      { sel: '[data-tour="feedback"]', title: '反馈', body: '遇到问题、或者想要新功能，点这里告诉我。可以留联系方式方便回复。', placement: 'bottom' },
      { sel: '[data-tour="settings"]', title: '设置', body: '主题、安装到桌面、检查更新和当前版本都在这里，点开后会再带你认一遍。', placement: 'bottom' },
      { sel: '[data-tour="theme"]', title: '切换主题', body: '深色 / 浅色一键切换，所有模块会跟着变。', placement: 'bottom' },
      { sel: '[data-tour="card-linear"]', before: portalShowTools, title: '① 线性方程组', body: '表格输入系数，精确分数求解，能看行最简形、参数化通解和矩阵变换动画。', placement: 'bottom' },
      { sel: '[data-tour="card-matrix"]', title: '② 矩阵计算与二次型', body: '矩阵加减乘、行列式、逆、秩，以及二次型配方与行列变换化简。', placement: 'bottom' },
      { sel: '[data-tour="card-set"]', title: '③ 有限集合运算', body: '交、并、差、对称差，集合关系，幂集与笛卡尔积，还有 Venn 图。', placement: 'bottom' },
  { sel: '[data-tour="card-derivative"]', title: '④ 导数与切线', body: '支持普通函数、参数方程、极坐标和隐函数求导；普通函数还可画图像、切线和自动播放，支持参数 a、b、k。', placement: 'top' },
      { sel: '[data-tour="card-calc-limit"]', title: '⑤ 极限', body: '函数极限与数列极限合并入口：左右极限、间断类型，以及通项、递推与收敛速度。', placement: 'bottom' },
      { sel: '[data-tour="card-calc-integral"]', title: '⑦ 积分', body: '不定积分与定积分、反常积分与收敛判断，一个入口处理。', placement: 'bottom' },
      { sel: '[data-tour="card-calc-series"]', title: '⑧ Σ 求和 / Π 连乘', body: '有限或无限项求和与连乘，闭式结果、敛散性与逐项演示。', placement: 'bottom' },
      { sel: '[data-tour="pdemo"]', before: portalShowDemos, title: '把“趋近”看见', body: '四段循环动画：函数极限、数列收敛、积分面积、级数逼近，可切换、可暂停。', placement: 'bottom' },
    ],

    'portal-settings': [
      { sel: '#settingsOverlay .fb-row', title: '主题', body: '深色 / 浅色在这里切换，设置会自动保存在本机。', placement: 'bottom' },
      { sel: '#settingsOverlay [data-pwa-install]', title: '安装到桌面 / 主屏', body: '把工具箱装成 App：手机、电脑都支持，装完有独立图标。', placement: 'bottom' },
      { sel: '#settingsOverlay #checkUpdateBtn', title: '检查更新', body: '看看当前是不是最新版本；有新版本会自动倒计时刷新。', placement: 'bottom' },
      { sel: '#settingsOverlay #buildInfo', title: '版本信息', body: '这里显示门户版本和矩阵模块的构建号，反馈问题时可以一并提供。', placement: 'top' },
    ],

    linear: [
      { welcome: true, title: '线性方程组', body: '输入增广矩阵的系数，就能精确求解，并查看每一步消元过程。' },
      { sel: '#coefficient-table', title: '输入系数', body: '按行填每个方程的系数，最后一列是常数项。支持分数，例如 1/2。', placement: 'bottom' },
      { sel: '#solve-button', title: '求解', body: '点这里计算。下方会给出判定结论、行最简形、通解和变换动画。', placement: 'bottom' },
      { sel: '#result-panel', title: '结果面板', body: '唯一解 / 无解 / 无穷多解都会写清楚，并做代回验证。', placement: 'top', before: prepareLinear },
      { sel: '#theme-toggle', title: '切换主题', body: '和门户共用同一套主题设置。', placement: 'bottom' },
    ],

    matrix: [
      { welcome: true, title: '矩阵计算与二次型', body: '左边是完整的矩阵工作台：两台矩阵 A、B，一排运算按钮和结果区。下面逐个介绍。' },
      { sel: '.slot[data-slot="A"] .slot-name', title: '矩阵名可以改', body: '点一下字母 <b>A</b> 就能改名（例如改成 X），最多 12 个字。运算按钮上的 A/B 会自动跟着变。', placement: 'bottom' },
      { sel: '.slot[data-slot="A"] .dims', title: '行数与列数', body: '两个下拉框设置这个矩阵是几行几列，范围 1~10。改尺寸会保留已有的数字。', placement: 'bottom' },
      { sel: '.slot[data-slot="A"] .slot-actions', title: '面板上的小按钮', body: '<b>ᵀ</b> 本次运算改用转置；<b>⁻¹</b> 改用逆矩阵；<b>存</b> 把当前矩阵存进历史；<b>插入</b> 插入对角矩阵或随机矩阵；<b>粘贴</b> 从 Excel 粘贴一片数字；<b>清空</b> 归零。', placement: 'bottom' },
      { sel: '.slot[data-slot="A"] .slot-foot', title: '一行输入', body: '也可以在这里按从左到右、从上到下的顺序输入所有数字，空格分隔，回车生效。', placement: 'top' },
      { sel: '.slot[data-slot="A"]', title: '矩阵里可以写参数', body: '格子里不只是数字和分数，还可以写 <b>a</b>、<b>b</b>、<b>x</b>，以及 <b>α</b>、<b>β</b>、<b>θ</b> 等希腊字母。含参数时自动交给符号引擎化简（因式分解、提公因式、三角恒等变换）。', placement: 'bottom' },
      { sel: '.slot[data-slot="B"]', title: '矩阵 B', body: 'B 的面板和 A 完全一样，同样可以改名、改尺寸、转置、求逆、保存。', placement: 'bottom' },
      { sel: '.ops', title: '基础运算', body: '<b>A + B</b> 加法、<b>A − B</b> 减法、<b>A × B</b> 乘法、<b>Aⁿ</b> 方阵幂；上方的「乘法顺序」可以切换 A×B 还是 B×A。', placement: 'bottom' },
      { sel: '[data-op="rankA"]', title: '行列式、秩、最简形、转置、逆', body: '<b>det A</b> 行列式、<b>秩 A</b> 秩、<b>最简形</b> 行最简形（高斯消元）、<b>Aᵀ</b> 转置、<b>A⁻¹</b> 逆矩阵；最简形 A、B 都可以。', placement: 'bottom' },
      { sel: '[data-op="rrefA"]', title: '高斯消元化为行最简形', body: '点「最简形 A / 最简形 B」，用高斯-约当消元把矩阵化为行最简形；动画会逐步展示交换行、倍乘、消元，每一步都能暂停观察。', placement: 'bottom' },
      { sel: '#qfBody', title: '二次型化简', body: '用当前 A（需对称）做配方法或行列变换，输出变换矩阵 C、标准形 D 和惯性指数，并可验算 CᵀAC。', placement: 'top' },
      { sel: '#resultBody', title: '结果区', body: '每一步计算的结果都在这里，可以复制或存进历史。', placement: 'top' },
      { sel: '#historyList', title: '历史矩阵', body: '存过的矩阵会留在这里，点「→ A / B」可以直接载入。', placement: 'top' },
      { sel: '#themeBtn', title: '切换主题', body: '和门户共用同一套主题设置。', placement: 'bottom' },
    ],

    'matrix-eigen': [
      { welcome: true, title: '特征值、特征向量与对角化', body: '用当前方阵 A 计算特征方程、特征值、特征向量，并判断能否对角化；所有结果由符号引擎化简。' },
      { sel: '.slot[data-slot="A"]', title: '输入 A 方阵', body: '先把行数和列数设为相同，再输入数字、分数或参数（含 α、β、θ 等希腊字母）。只有方阵才有特征值。', placement: 'bottom' },
      { sel: '.slot[data-slot="A"] .slot-actions', title: '转置 / 求逆', body: '如果先点了 ᵀ 或 ⁻¹，特征值模块会对变换后的 A 进行计算。', placement: 'bottom' },
      { sel: '.eigen-card', title: '特征值模块', body: '「计算特征值与对角化」会输出特征方程、特征值（代数/几何重数）、特征向量基础解系，以及 P⁻¹AP = D。', placement: 'top' },
      { sel: '[data-eigen="run"]', title: '计算特征值与对角化', body: '特征方程会先因式分解、化简再给出；特征向量通解用 k₁、k₂… 表示；可对角化时给出 P、D、P⁻¹。', placement: 'bottom' },
      { sel: '[data-eigen="trace"]', title: '迹', body: '单独计算 tr(A)，结果也会出现在特征值结果里。', placement: 'bottom' },
      { sel: '#eigenBody', title: '结果区', body: '特征方程用竖式分数和上标显示；如果矩阵不可对角化，会说明特征向量不足。', placement: 'top' },
      { sel: '#historyList', title: '历史矩阵', body: '算过的 A 可以存进历史，点「→ A」重新载入。', placement: 'top' },
      { sel: '#themeBtn', title: '切换主题', body: '和门户共用同一套主题设置。', placement: 'bottom' },
    ],

    set: [
      { welcome: true, title: '有限集合运算', body: '输入两个集合，一次算出交并差、关系、幂集、笛卡尔积和 Venn 图。' },
      { sel: '#set-a', title: '集合 A', body: '元素用空格分隔，例如 1 2 3；也可以写 {1,2} 形式。', placement: 'bottom' },
      { sel: '#set-b', title: '集合 B', body: 'A 里按回车会自动跳到 B。', placement: 'bottom' },
      { sel: '#parse-set-button', title: '解析并计算', body: '点这里开始计算，结果会分组折叠显示。', placement: 'bottom' },
      { sel: '#set-results', title: '结果区', body: '展开每个分组看详情：基数、关系、幂集、笛卡尔积、Venn 图。', placement: 'top', before: prepareSet },
      { sel: '.set-op-card[data-operation="intersection"]', title: '四张运算卡片可以点', body: '<b>A∩B</b> 交集、<b>A∪B</b> 并集、<b>A−B</b> 差集、<b>A△B</b> 对称差。点任意一张卡片，下面的 Venn 图会高亮对应区域；再点一次取消高亮。', placement: 'top', before: prepareSet },
      { sel: '#set-venn-section', title: 'Venn 图高亮', body: '高亮的是当前卡片对应的区域，旁边会显示说明文字。点「清除高亮」可以恢复。', placement: 'top', before: showVennIntersection },
      { sel: '#theme-toggle', title: '切换主题', body: '和门户共用同一套主题设置。', placement: 'bottom' },
    ],

    demos: [
      { welcome: true, title: '把“趋近”看见', body: '四段循环动画，把极限、收敛、累积与逼近放到同一张坐标纸上。' },
      { sel: '#demoRail', title: '四段演示', body: '点左侧任意一段：函数极限、数列收敛、积分面积、级数逼近，右侧立即切换。', placement: 'right' },
      { sel: '#demoCanvas', title: '坐标纸', body: '动画里的点、柱子、面积都会随进度变化；悬停或切到后台会自动暂停。', placement: 'bottom' },
      { sel: '#demoReadout', title: '实时读数', body: '这里显示当前的关键数值，例如 δ、aₙ、面积或部分和。', placement: 'top' },
      { sel: '#demoToggle', title: '播放 / 暂停', body: '随时暂停观察某一帧；下方的进度条显示当前循环位置。', placement: 'top' },
    ],

    calc: [
      { welcome: true, title: '符号计算工作台', body: '四个工具共用一套页面：函数极限、数列极限、积分、Σ/Π。这里以当前工具为例，30 秒认识输入和结果。' },
      { sel: '#tool-form', title: '输入条件', body: '左侧填写函数/通项、极限点或上下界；点「试一试」里的示例可以快速填入。', placement: 'right' },
      { sel: '#calc-button', title: '开始计算', body: '点这里把表达式交给 SymPy 服务，解析解优先，数值只用于交叉验证。', placement: 'right' },
      { sel: '#result-card', title: '结果区', body: '右边依次给出解析结果、数值表、图像和展开式；首次调用可能较慢。', placement: 'left' },
      { sel: '.calc-top-back', title: '返回门户', body: '随时回到数学工具箱，换用其他工具。', placement: 'bottom' },
    ],

    derivative: [
      { welcome: true, title: '导数与切线', body: '支持普通函数、参数方程、极坐标和隐函数求导；普通函数还可画图像、算切线，切点可以自动播放。' },
      { sel: '.derivative-mode-bar', title: '四种求导模式', body: '普通函数、参数方程、极坐标、隐函数。参数方程、极坐标和隐函数当前显示求导公式结果。', placement: 'bottom' },
      { sel: '#function-input', title: '输入函数', body: '支持多项式、sin/cos/tan/ln/exp/sqrt，也可以带参数 a、b、k，或 α、β、θ 等希腊字母（最多 4 个）。', placement: 'bottom' },
      { sel: '.function-keypad', title: '快捷输入', body: 'x²、eˣ、sin、tan、√ 等一键插入，选中内容会被包裹。', placement: 'bottom' },
      { sel: '#derive-button', title: '求导', body: '点这里解析并求导，结果和切线一起出来。', placement: 'bottom' },
      { sel: '#function-plot', title: '函数图像', body: '可拖动平移、滚轮或滑杆缩放；勾选「自动缩放到切点」后切点始终可见。', placement: 'top', before: prepareDerivative },
      { sel: '.plot-controls', title: '自动播放与参数', body: '播放切点沿曲线移动，速度可调；参数可各自设定变化范围。', placement: 'top', before: prepareDerivative },
    ],
  };
})();
