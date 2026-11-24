(function () {
  'use strict';

  const { Fraction } = window.HA;
  const { test, assert, assertEqual, assertThrows } = window.Test;

  test('Fraction：约分与符号归一', () => {
    assertEqual(Fraction.from('2/4').toString(), '1/2');
    assertEqual(Fraction.from('-2/-4').toString(), '1/2');
    assertEqual(Fraction.from('2/-4').toString(), '-1/2');
    assertEqual(Fraction.from('0/5').toString(), '0');
    assertEqual(Fraction.from('9/12').toString(), '3/4');
  });

  test('Fraction：四则运算', () => {
    assertEqual(Fraction.from('1/3').add(Fraction.from('1/6')).toString(), '1/2');
    assertEqual(Fraction.from('1/2').sub(Fraction.from('2/3')).toString(), '-1/6');
    assertEqual(Fraction.from('3/4').mul(Fraction.from('2/3')).toString(), '1/2');
    assertEqual(Fraction.from('3/4').div(Fraction.from('9/8')).toString(), '2/3');
    assertEqual(Fraction.from(3).div(Fraction.from(4)).toString(), '3/4');
  });

  test('Fraction：倒数与相反数', () => {
    assert(Fraction.from('0').isZero());
    assertEqual(Fraction.from('-2/3').inv().toString(), '-3/2');
    assertEqual(Fraction.from('-2/3').neg().toString(), '2/3');
  });

  test('Fraction：0 不能作分母或除数', () => {
    assertThrows(() => Fraction.from('1/0'), '分母为 0 应报错');
    assertThrows(() => Fraction.from('0').inv(), '0 没有倒数');
    assertThrows(() => Fraction.from('1').div(Fraction.from('0')), '除以 0 应报错');
  });

  test('Fraction：非法输入会报错', () => {
    assertThrows(() => Fraction.from('1.5'), '小数应被拒绝');
    assertThrows(() => Fraction.from('abc'), '非数字应被拒绝');
    assertThrows(() => Fraction.from('1/2/3'), '多重斜杠应被拒绝');
    assertThrows(() => Fraction.from(''), '空字符串应被拒绝');
    assertThrows(() => Fraction.from(1.5), '非整数 number 应被拒绝');
  });

  test('Fraction：大整数仍然精确', () => {
    const big = Fraction.from('9007199254740993/3');
    assertEqual(big.toString(), '3002399751580331');
    assertEqual(big.mul(Fraction.from(3)).toString(), '9007199254740993');
  });

  test('Fraction：比较、整数判断与 LaTeX', () => {
    assertEqual(Fraction.from('1/3').compare(Fraction.from('1/2')), -1);
    assertEqual(Fraction.from('3/2').compare(Fraction.from('1/2')), 1);
    assertEqual(Fraction.from('2/2').compare(Fraction.from('1')), 0);
    assert(Fraction.from('4/2').isInteger());
    assertEqual(Fraction.from('4/2').toString(), '2');
    assertEqual(Fraction.from('-1/2').toLatex(), '-\\frac{1}{2}');
  });
})();
