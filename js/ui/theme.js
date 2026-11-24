/**
 * 主题控制：深色为默认，亮色可切换并持久化。
 * 首屏主题由页面 <head> 中的内联脚本提前设置，避免闪烁。
 */
(function (HA) {
  'use strict';

  const UI = HA.UI = HA.UI || {};
  const STORAGE_KEY = 'ha-theme';

  let elements = null;

  function current() {
    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  }

  function updateButton(theme) {
    if (!elements) return;

    const isDark = theme === 'dark';
    elements.icon.textContent = isDark ? '☀' : '☾';
    elements.label.textContent = isDark ? '亮色' : '暗色';
    elements.button.setAttribute(
      'aria-label',
      isDark ? '切换到亮色主题' : '切换到暗色主题',
    );
    elements.button.setAttribute('aria-pressed', String(!isDark));
  }

  function apply(theme, persist) {
    const next = theme === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;

    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch (error) {
        // 本地存储不可用时仅切换当前页面。
      }
    }

    updateButton(next);
  }

  function toggle() {
    apply(current() === 'dark' ? 'light' : 'dark', true);
  }

  function init() {
    if (elements) return;

    elements = {
      button: document.getElementById('theme-toggle'),
      icon: document.getElementById('theme-icon'),
      label: document.getElementById('theme-label'),
    };

    if (!elements.button) return;

    updateButton(current());
    elements.button.addEventListener('click', toggle);
  }

  UI.theme = Object.freeze({ init, apply, toggle, current });
})(window.HA = window.HA || {});
