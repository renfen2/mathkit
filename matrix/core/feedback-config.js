/* =========================================================
   feedback-config.js —— 反馈通道配置
   ---------------------------------------------------------
   填法（30 秒）：
   1. 打开 https://web3forms.com → 输入邮箱 → 收到 Access Key
   2. 把 Key 填到下面 accessKey
   留空时，点「反馈」会提示"通道未配置"，不会发送。
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FeedbackConfig = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  return {
    accessKey: 'ec4ebb06-2c5f-4b71-9932-b02b68ff3be3',   // 已配置
    endpoint: 'https://api.web3forms.com/submit',
    subjectPrefix: '[矩阵计算器]'
  };
});
