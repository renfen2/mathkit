/**
 * tours.js —— 各页面的新手引导步骤（纯数据）
 *
 * onboarding.js 会按 <body data-tour-page="..."> 自动取对应步骤。
 * 步骤格式见 onboarding.js 顶部注释。
 */
(function () {
  'use strict';

  /* 有些目标只有操作后才出现，引导到那一步前先自动准备数据 */
  function clickIf(selector) {
    var node = document.querySelector(selector);
    if (node) node.click();
  }

  function prepareLinear() {
    if (document.getElementById('result-panel').hidden) clickIf('[data-example="unique"]');
  }

  function prepareSet() {
    var results = document.getElementById('set-results');
    if (results && results.hidden) {
      clickIf('#example-set-button');
      clickIf('#parse-set-button');
    }
  }

  function prepareDerivative() {
    /* SVG 元素没有 offsetParent，用外层面板的 hidden 判断 */
    var panel = document.getElementById('derivative-plot-panel');
    if (panel && !panel.hidden) return;

    var input = document.getElementById('function-input');
    if (!input) return;
    if (!input.value.trim()) {
      clickIf('#example-derivative-button');
    } else {
      clickIf('#derive-button');
    }
  }

  window.TOURS = {
    portal: [
      {
        welcome: true,
        title: '欢迎来到数学工具箱',
        body: '这里把线性方程组、矩阵计算、集合运算、导数与切线四个工具放在一个入口。花 30 秒带你熟悉一下。',
      },
      { sel: '[data-tour="sync"]', title: '云同步', body: '把历史矩阵在手机和电脑之间同步。两台设备输入同一个配对码即可，不用注册账号。', placement: 'bottom' },
      { sel: '[data-tour="feedback"]', title: '反馈', body: '遇到问题、或者想要新功能，点这里告诉我。可以留联系方式方便回复。', placement: 'bottom' },
      { sel: '[data-tour="settings"]', title: '设置', body: '主题、安装到桌面、检查更新和当前版本都在这里，点开后会再带你认一遍。', placement: 'bottom' },
      { sel: '[data-tour="theme"]', title: '切换主题', body: '深色 / 浅色一键切换，所有模块会跟着变。', placement: 'bottom' },
      { sel: '[data-tour="card-linear"]', title: '① 线性方程组', body: '表格输入系数，精确分数求解，能看行最简形、参数化通解和矩阵变换动画。', placement: 'bottom' },
      { sel: '[data-tour="card-matrix"]', title: '② 矩阵计算与二次型', body: '矩阵加减乘、行列式、逆、秩，以及二次型配方与行列变换化简。', placement: 'bottom' },
      { sel: '[data-tour="card-set"]', title: '③ 有限集合运算', body: '交、并、差、对称差，集合关系，幂集与笛卡尔积，还有 Venn 图。', placement: 'bottom' },
      { sel: '[data-tour="card-derivative"]', title: '④ 导数与切线', body: '输入函数解析求导，画函数图像和切线，切点可自动播放，支持参数 a、b、k。', placement: 'top' },
    ],

    'portal-settings': [
      { sel: '#settingsOverlay .fb-row', title: '主题', body: '深色 / 浅色在这里切换，设置会自动保存在本机。', placement: 'bottom' },
      { sel: '#settingsOverlay [data-pwa-install]', title: '安装到桌面 / 主屏', body: '把工具箱装成 App：手机、电脑都支持，装完有独立图标。', placement: 'bottom' },
      { sel: '#settingsOverlay #checkUpdateBtn', title: '检查更新', body: '看看当前是不是最新版本；有新版本会提示刷新。', placement: 'bottom' },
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
      { welcome: true, title: '矩阵计算与二次型', body: '左边是完整的矩阵工作台：两台矩阵 A、B，运算按钮和结果区。' },
      { sel: '.slots', title: '两个矩阵', body: 'A、B 分别设置行数和列数，格子或一行输入都可以。', placement: 'bottom' },
      { sel: '[data-op="detA"]', title: '运算按钮', body: '加减乘、转置、行列式、逆、秩都在这一排；乘法顺序可以在上方切换。', placement: 'bottom' },
      { sel: '#qfBody', title: '二次型化简', body: '用当前 A（需对称）做配方法或行列变换，输出变换矩阵、标准形和惯性指数。', placement: 'top' },
      { sel: '#resultBody', title: '结果区', body: '每一步计算的结果在这里显示，可以复制或存进历史。', placement: 'top' },
      { sel: '#historyList', title: '历史矩阵', body: '存过的矩阵会留在这里，方便下次直接调用。', placement: 'top' },
      { sel: '#themeBtn', title: '切换主题', body: '和门户共用同一套主题设置。', placement: 'bottom' },
    ],

    set: [
      { welcome: true, title: '有限集合运算', body: '输入两个集合，一次算出交并差、关系、幂集、笛卡尔积和 Venn 图。' },
      { sel: '#set-a', title: '集合 A', body: '元素用空格分隔，例如 1 2 3；也可以写 {1,2} 形式。', placement: 'bottom' },
      { sel: '#set-b', title: '集合 B', body: 'A 里按回车会自动跳到 B。', placement: 'bottom' },
      { sel: '#parse-set-button', title: '解析并计算', body: '点这里开始计算，结果会分组折叠显示。', placement: 'bottom' },
      { sel: '#set-results', title: '结果区', body: '展开每个分组看详情：基数、关系、幂集、笛卡尔积、Venn 图。', placement: 'top', before: prepareSet },
    ],

    derivative: [
      { welcome: true, title: '导数与切线', body: '输入函数，自动求导、画图像、算切线；切点可以自动播放。' },
      { sel: '#function-input', title: '输入函数', body: '支持多项式、sin/cos/tan/ln/exp/sqrt，也可以带参数 a、b、k（最多 4 个）。', placement: 'bottom' },
      { sel: '.function-keypad', title: '快捷输入', body: 'x²、eˣ、sin、tan、√ 等一键插入，选中内容会被包裹。', placement: 'bottom' },
      { sel: '#derive-button', title: '求导', body: '点这里解析并求导，结果和切线一起出来。', placement: 'bottom' },
      { sel: '#function-plot', title: '函数图像', body: '可拖动平移、滚轮或滑杆缩放；勾选「自动缩放到切点」后切点始终可见。', placement: 'top', before: prepareDerivative },
      { sel: '.plot-controls', title: '自动播放与参数', body: '播放切点沿曲线移动，速度可调；参数可各自设定变化范围。', placement: 'top', before: prepareDerivative },
    ],
  };
})();
