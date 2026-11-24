import test from 'node:test';
import assert from 'node:assert/strict';

import '../core/parser.js';
const P = globalThis.CellParser;
const parse = P.parseCell;

const near = (a, b, eps = 1e-12) => Math.abs(a - b) <= eps;

/* ---------------- 基础 ---------------- */

test('空值当 0', () => {
  assert.equal(parse(''), 0);
  assert.equal(parse('   '), 0);
  assert.equal(parse(null), 0);
  assert.equal(parse(undefined), 0);
});

test('普通数字 / 科学计数法', () => {
  assert.equal(parse('123'), 123);
  assert.equal(parse('-1.5'), -1.5);
  assert.equal(parse('1e-3'), 0.001);
  assert.equal(parse('.5'), 0.5);
  assert.equal(parse('+2'), 2);
});

test('分数', () => {
  assert.equal(parse('1/2'), 0.5);
  assert.equal(parse('-3/4'), -0.75);
  assert.throws(() => parse('1/0'), (e) => e.name === 'ParseError' && /不能为 0/.test(e.message));
});

test('幂：^ 与 **', () => {
  assert.equal(parse('10^9'), 1e9);
  assert.equal(parse('10**9'), 1e9);
  assert.equal(parse('2^-3'), 0.125);
  assert.equal(parse('2**-2'), 0.25);
});

test('四则运算与括号', () => {
  assert.equal(parse('2*3+1'), 7);
  assert.equal(parse('(1+2)*3'), 9);
  assert.equal(parse('2^3^2'), 512);   // 右结合
  assert.equal(parse('-2^2'), -4);     // 先幂后负号
});

/* ---------------- 函数 ---------------- */

test('三角函数：默认弧度', () => {
  assert.ok(near(parse('sin(0)'), 0));
  assert.ok(near(parse('cos(pi)'), -1));
  assert.ok(near(parse('sin(pi/2)'), 1));
});

test('三角函数：° 表示角度', () => {
  assert.ok(near(parse('sin(30°)'), 0.5));
  assert.ok(near(parse('cos(60°)'), 0.5));
  assert.ok(near(parse('tan(45°)'), 1));
  assert.ok(near(parse('sin(30deg)'), 0.5));
  assert.ok(near(parse('cos(180°)'), -1));
});

test('常用函数', () => {
  assert.ok(near(parse('sqrt(2)'), Math.SQRT2));
  assert.equal(parse('abs(-3)'), 3);
  assert.ok(near(parse('ln(e)'), 1));
  assert.ok(near(parse('log(100)'), 2));
  assert.ok(near(parse('exp(0)'), 1));
  assert.ok(near(parse('atan(1)') * 4, Math.PI));
});

test('常数', () => {
  assert.ok(near(parse('pi'), Math.PI));
  assert.ok(near(parse('π'), Math.PI));
  assert.ok(near(parse('e'), Math.E));
});

test('复合表达式', () => {
  assert.ok(near(parse('2*sin(30°)'), 1));
  assert.ok(near(parse('sqrt(2)/2'), Math.SQRT1_2));
  assert.ok(near(parse('sin(45°)^2 + cos(45°)^2'), 1));
});

/* ---------------- 错误 ---------------- */

test('非法输入给出中文提示', () => {
  assert.throws(() => parse('abc'), (e) => e.name === 'ParseError' && /不认识的函数或常数/.test(e.message));
  assert.throws(() => parse('foo(1)'), (e) => /不认识的函数或常数/.test(e.message));
  assert.throws(() => parse('sin 30'), (e) => /需要括号/.test(e.message));
  assert.throws(() => parse('(1+2'), (e) => /缺少右括号/.test(e.message));
  assert.throws(() => parse('1+'), (e) => /表达式不完整/.test(e.message));
  assert.throws(() => parse('sqrt(-1)'), (e) => /不能是负数/.test(e.message));
  assert.throws(() => parse('ln(0)'), (e) => /必须大于 0/.test(e.message));
  assert.throws(() => parse('1/0'), (e) => /除数不能为 0/.test(e.message));
});

test('-0 归一为 0', () => {
  assert.ok(Object.is(parse('-0'), 0));
  assert.ok(Object.is(parse('-1*0'), 0));
});

test('parseMatrix 带行列定位的错误信息', () => {
  assert.throws(() => P.parseMatrix([['1', '2'], ['x', '4']]), (e) => /第 2 行第 1 列/.test(e.message));
  assert.deepEqual(P.parseMatrix([['1/2', '2'], ['3', 'sqrt(4)']]), [[0.5, 2], [3, 2]]);
});
