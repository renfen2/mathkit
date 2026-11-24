/**
 * 极简浏览器测试运行器：不依赖任何框架。
 * 测试文件先注册用例，页面加载完成后统一执行并写入 DOM。
 */
(function (window) {
  'use strict';

  const cases = [];

  function test(name, fn) {
    if (typeof name !== 'string' || name.trim() === '') {
      throw new Error('测试名称不能为空');
    }
    if (typeof fn !== 'function') {
      throw new Error(`测试“${name}”没有提供函数`);
    }
    cases.push({ name, fn });
  }

  function assert(condition, message) {
    if (!condition) throw new Error(message || '断言失败');
  }

  function assertEqual(actual, expected, message) {
    const actualText = String(actual);
    const expectedText = String(expected);
    if (actualText !== expectedText) {
      throw new Error(`${message || '值不相等'}：期望 ${expectedText}，实际 ${actualText}`);
    }
  }

  function assertThrows(fn, message) {
    let thrown = null;
    try {
      fn();
    } catch (error) {
      thrown = error;
    }
    if (!thrown) throw new Error(message || '期望抛出异常，但没有抛出');
    return thrown;
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[character]));
  }

  function run() {
    const summary = document.getElementById('test-summary');
    const list = document.getElementById('test-results');
    if (!summary || !list) throw new Error('测试页缺少 #test-summary 或 #test-results');

    const results = cases.map(({ name, fn }) => {
      try {
        fn();
        return { name, ok: true };
      } catch (error) {
        return { name, ok: false, error };
      }
    });

    const passed = results.filter((result) => result.ok).length;
    const failed = results.length - passed;

    summary.textContent = `共 ${results.length} 项：通过 ${passed}，失败 ${failed}`;
    summary.className = `test-summary ${failed === 0 ? 'pass' : 'fail'}`;
    document.body.dataset.testStatus = failed === 0 ? 'pass' : 'fail';

    list.innerHTML = results.map(({ name, ok, error }) => {
      if (ok) {
        return `<li class="pass"><span class="mark">PASS</span>${escapeHtml(name)}</li>`;
      }
      const detail = error && (error.stack || error.message)
        ? (error.stack || error.message)
        : String(error);
      return `<li class="fail"><span class="mark">FAIL</span>${escapeHtml(name)}`
        + `<pre>${escapeHtml(detail)}</pre></li>`;
    }).join('');

    if (failed > 0) {
      console.error('失败用例：', results.filter((result) => !result.ok));
    } else {
      console.info(`全部 ${passed} 项测试通过`);
    }
  }

  window.Test = Object.freeze({ test, assert, assertEqual, assertThrows, run });

  if (document.readyState === 'complete') {
    run();
  } else {
    document.addEventListener('DOMContentLoaded', run);
  }
})(window);
