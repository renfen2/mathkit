/* =========================================================
   history-rules.js —— 逻辑层：矩阵该不该进历史的规则
   纯函数，不碰界面、不碰存储，可单独测试。
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HistoryRules = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /** 全 0 矩阵（按数值判断，容忍 -0） */
  function isZeroMatrix(m) {
    return m.every((row) => row.every((v) => v === 0 || Object.is(v, -0)));
  }

  /**
   * 输入框里的矩阵要不要存进历史
   * @param {number[][]} matrix
   * @param {{preset?: string|null}} slot 槽位状态（preset 表示来自一键插入）
   */
  function shouldSaveInput(matrix, slot) {
    if (slot && slot.preset) return false;   /* 单位/零/全1/对角：一键插入的不记录 */
    return !isZeroMatrix(matrix);
  }

  return { isZeroMatrix, shouldSaveInput };
});
