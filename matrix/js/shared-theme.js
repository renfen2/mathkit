/* 共享主题：与工具箱门户共用 localStorage 键 ha-theme
   ---------------------------------------------------
   门户里切亮色 → 矩阵计算器也亮色；反过来同理。
   在 <head> 里尽早加载，避免先闪一下深色。 */
(function () {
  'use strict';
  var KEY = 'ha-theme';

  function read() {
    try {
      var value = localStorage.getItem(KEY);
      return value === 'light' || value === 'dark' ? value : null;
    } catch (error) {
      return null;
    }
  }

  function write(theme) {
    try {
      localStorage.setItem(KEY, theme === 'light' ? 'light' : 'dark');
    } catch (error) { /* 忽略 */ }
  }

  var early = read();
  if (early) document.documentElement.setAttribute('data-theme', early);

  window.SharedTheme = { read: read, write: write };
})();
