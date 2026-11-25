/**
 * theme-storage.js —— 主题持久化（数据层）
 *
 * 全项目只有这里直接访问 localStorage['ha-theme']；
 * 界面层通过 HA.Data.Theme.read() / write() 使用，不再自己碰 localStorage。
 */
(function (HA) {
  'use strict';

  const KEY = 'ha-theme';
  const VALID = new Set(['light', 'dark']);

  function read() {
    try {
      const value = localStorage.getItem(KEY);
      return VALID.has(value) ? value : null;
    } catch (error) {
      return null;
    }
  }

  function write(theme) {
    const next = theme === 'light' ? 'light' : 'dark';
    try {
      localStorage.setItem(KEY, next);
      return true;
    } catch (error) {
      return false;
    }
  }

  HA.Data = HA.Data || {};
  HA.Data.Theme = Object.freeze({ KEY, read, write });
})(window.HA = window.HA || {});
