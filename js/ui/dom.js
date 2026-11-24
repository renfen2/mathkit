/**
 * UI 基础工具：只放无业务含义的 DOM 辅助函数。
 */
(function (HA) {
  'use strict';

  const UI = HA.UI = HA.UI || {};

  function byId(id) {
    const element = document.getElementById(id);
    if (!element) throw new Error(`缺少页面元素：#${id}`);
    return element;
  }

  function setHidden(element, hidden) {
    element.hidden = Boolean(hidden);
  }

  function on(element, eventName, handler, options) {
    element.addEventListener(eventName, handler, options);
  }

  UI.dom = Object.freeze({ byId, setHidden, on });
})(window.HA = window.HA || {});
