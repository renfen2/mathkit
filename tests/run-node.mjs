/**
 * Node CLI 测试运行器（合并后统一入口）
 *
 * 背景：工具箱原有 77 项测试只能在浏览器 tests.html 里跑；
 * 合并后需要一个命令行入口，才能“先有检查再动结构”。
 *
 * 做法：模拟浏览器环境（window/HA/Test），按 tests.html 的顺序
 * 依次加载源码与测试文件，最后统一执行。
 *
 * 用法：node tests/run-node.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), '..');

const SOURCES = [
  'js/data/theme-storage.js',
  'js/domain/settings-service.js',
  'js/core/fraction.js',
  'js/core/matrix.js',
  'js/core/steps.js',
  'js/core/matrix-ops-adapter.js',
  'js/core/validate.js',
  'js/domain/system-solver.js',
  'analysis/set/set-core.js',
  'analysis/derivative/derivative-core.js',
  'js/domain/analysis-demos-core.js'
];

const TEST_FILES = [
  'tests/fraction.test.js',
  'tests/matrix.test.js',
  'tests/adapter.test.js',
  'tests/validate.test.js',
  'tests/system-solver.test.js',
  'tests/set-core.test.js',
  'tests/derivative-core.test.js',
  'tests/theme-storage.test.js',
  'tests/settings-service.test.js',
  'tests/analysis-demos.test.js'
];

/* ---------- 极简浏览器环境 ---------- */
/* 数据层测试需要 localStorage：Node 下用内存实现兜底 */
if (!globalThis.localStorage) {
  const store = new Map();
  globalThis.localStorage = {
    getItem(key) { return store.has(key) ? store.get(key) : null; },
    setItem(key, value) { store.set(key, String(value)); },
    removeItem(key) { store.delete(key); },
    clear() { store.clear(); }
  };
}
/* 数据层测试需要 localStorage：Node 下用内存实现兜底 */
if (!globalThis.localStorage) {
  const store = new Map();
  globalThis.localStorage = {
    getItem(key) { return store.has(key) ? store.get(key) : null; },
    setItem(key, value) { store.set(key, String(value)); },
    removeItem(key) { store.delete(key); },
    clear() { store.clear(); }
  };
}
const cases = [];

globalThis.window = globalThis;
globalThis.document = {
  readyState: 'complete',
  addEventListener() {},
  getElementById() { return null; },
  querySelector() { return null; }
};

globalThis.Test = Object.freeze({
  test(name, fn) {
    if (typeof name !== 'string' || !name.trim()) throw new Error('测试名称不能为空');
    if (typeof fn !== 'function') throw new Error(`测试“${name}”没有提供函数`);
    cases.push({ name, fn });
  },
  assert(condition, message) {
    if (!condition) throw new Error(message || '断言失败');
  },
  assertEqual(actual, expected, message) {
    const a = String(actual);
    const b = String(expected);
    if (a !== b) throw new Error(`${message || '值不相等'}：期望 ${b}，实际 ${a}`);
  },
  assertThrows(fn, message) {
    let thrown = null;
    try { fn(); } catch (error) { thrown = error; }
    if (!thrown) throw new Error(message || '期望抛出异常，但没有抛出');
    return thrown;
  },
  run() {}
});

function load(rel) {
  const full = path.join(ROOT, rel);
  const code = fs.readFileSync(full, 'utf8');
  vm.runInThisContext(code, { filename: full });
}

let loadError = null;
for (const file of [...SOURCES, ...TEST_FILES]) {
  try { load(file); } catch (error) { loadError = `${file}: ${error.message}`; break; }
}

if (loadError) {
  console.error('加载失败：', loadError);
  process.exit(1);
}

/* ---------- 执行 ---------- */
let passed = 0;
const failures = [];

for (const { name, fn } of cases) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    failures.push({ name, error });
  }
}

console.log(`共 ${cases.length} 项：通过 ${passed}，失败 ${failures.length}`);
for (const { name, error } of failures) {
  console.error(`FAIL  ${name}\n      ${(error && error.message) || error}`);
}

process.exit(failures.length === 0 ? 0 : 1);
