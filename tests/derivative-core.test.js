(function () {
  'use strict';

  const {
    derive,
    deriveParametric,
    derivePolar,
    deriveImplicit,
    formatHtml,
    parse,
    evaluate,
    parsePoint,
    tangent,
    DerivativeError,
  } = window.HA.Analysis.Derivative;
  const { test, assert, assertEqual, assertThrows } = window.Test;

  test('导数：多项式', () => {
    const result = derive('x^2 - 2*x');
    assertEqual(result.inputText, 'x^2 - 2*x');
    assertEqual(result.derivativeText, '2*x - 2');
  });

  test('导数：支持 2x 隐式乘法', () => {
    const result = derive('x^2 - 2x + 1');
    assertEqual(result.inputText, 'x^2 - 2*x + 1');
    assertEqual(result.derivativeText, '2*x - 2');
  });

  test('导数：幂与常数', () => {
    assertEqual(derive('x^3').derivativeText, '3*x^2');
    assertEqual(derive('5').derivativeText, '0');
    assertEqual(derive('x').derivativeText, '1');
  });

  test('导数：sin 与 cos', () => {
    assertEqual(derive('sin(x)').derivativeText, 'cos(x)');
    assertEqual(derive('cos(x)').derivativeText, '-sin(x)');
  });

  test('导数：e^x 与 ln(x)', () => {
    assertEqual(derive('e^x').derivativeText, 'e^x');
    assertEqual(derive('ln(x)').derivativeText, '1/x');
  });

  test('导数：乘积法则', () => {
    assertEqual(derive('x*sin(x)').derivativeText, 'sin(x) + x*cos(x)');
  });

  test('导数：链式法则', () => {
    assertEqual(derive('sin(x^2)').derivativeText, '2*cos(x^2)*x');
  });

  test('导数：商法则', () => {
    assertEqual(derive('1/x').derivativeText, '-1/x^2');
  });

  test('导数：tan 与链式法则', () => {
    const result = derive('tan(x)');
    assertEqual(result.derivativeText, '1/cos(x)^2');
    const atZero = tangent(result.ast, result.derivative, 0);
    assertEqual(atZero.slopeText, '1');
    assertEqual(atZero.equation, 'y = x');
    /* tan 在 π/2 无定义 */
    assertThrows(() => tangent(result.ast, result.derivative, Math.PI / 2));
  });

  test('导数：sqrt 与定义域', () => {
    const result = derive('sqrt(x)');
    assertEqual(result.derivativeText, '1/(2*sqrt(x))');
    const atFour = tangent(result.ast, result.derivative, 4);
    assertEqual(atFour.pointText, '(4, 2)');
    assertEqual(atFour.slopeText, '0.25');
    assertThrows(() => tangent(result.ast, result.derivative, 0), 'sqrt 在 0 处无定义');
    assertThrows(() => tangent(result.ast, result.derivative, -1));
  });

  test('导数：x^x（底数与指数都含 x）', () => {
    const result = derive('x^x');
    const atOne = tangent(result.ast, result.derivative, 1);
    assertEqual(atOne.pointText, '(1, 1)');
    assertEqual(atOne.slopeText, '1');
    assertEqual(atOne.equation, 'y = x');
  });

  test('导数：参数 a 按常数处理，式子里保留 a', () => {
    const D = window.HA.Analysis.Derivative;
    D.setParam('a', 1);
    const result = derive('a*x^2');
    assert(result.derivativeText.includes('a'), '导数式应包含 a');
    D.setParam('a', 3);
    assertEqual(evaluate(result.derivative, 2), 12);
    const t = tangent(result.ast, result.derivative, 2);
    assertEqual(t.pointText, '(2, 12)');
    assertEqual(t.slopeText, '12');
    assertEqual(t.equation, 'y = 12x - 12');
    assertThrows(() => D.setParam('x', 1));
    assertThrows(() => D.setParam('e', 1));
  });

  test('导数：多参数 a、b、k', () => {
    const D = window.HA.Analysis.Derivative;
    const ast = D.parse('a*x^2 + b*x + k');
    const names = D.collectParams(ast);
    assertEqual(names.join(','), 'a,b,k');

    const d = D.differentiate(ast);
    assert(D.format(d).includes('a'));
    assert(D.format(d).includes('b'));

    D.setParam('a', 2);
    D.setParam('b', 3);
    D.setParam('k', 5);
    assertEqual(D.evaluate(ast, 1), 10);
    assertEqual(D.evaluate(d, 1), 7);

    D.setParam('a', 1);
    D.setParam('b', 1);
    D.setParam('k', 1);
    assertThrows(() => D.setParam('x', 1), 'x 不是参数');
    assertThrows(() => D.setParam('e', 1), 'e 不是参数');
    assertThrows(() => D.setParam('ab', 1), '多字母不是参数');
  });

  test('导数：参数上限 4 个', () => {
    const D = window.HA.Analysis.Derivative;
    assertEqual(D.MAX_PARAMS, 4);
    const four = D.parse('a*x + b*x^2 + c*x^3 + d');
    assertEqual(D.collectParams(four).length, 4);
    assertThrows(() => D.parse('a + b + c + d + f'), '第 5 个参数应报错');
  });

  test('导数：仍不支持的高级函数', () => {
    assertThrows(() => derive('arcsin(x)'), 'arcsin');
    assertThrows(() => derive('log(x)'), 'log');
  });

  test('导数：参数方程 dy/dx', () => {
    const result = deriveParametric('t^2', 't^3');
    assertEqual(result.xText, 't^2');
    assertEqual(result.yText, 't^3');
    assertEqual(result.dxText, '2*t');
    assertEqual(result.dyText, '3*t^2');
    assertEqual(result.derivativeText, '3*t/2');
    assert(formatHtml(parse('3*t/2')).includes('mi-frac'), '答案应使用竖式分数');
    assert(formatHtml(parse('t^2')).includes('mi-sup'), '答案应使用上标');

    const line = deriveParametric('t', 't^2');
    assertEqual(line.derivativeText, '2*t');
    assertThrows(() => deriveParametric('1', 't^2'), "x'(t)");
  });

  test('导数：极坐标 dy/dx', () => {
    const circle = derivePolar('1');
    assertEqual(circle.derivativeText, '-cos(θ)/sin(θ)');
    const spiral = derivePolar('theta');
    assertEqual(spiral.derivativeText, '(sin(θ) + θ*cos(θ))/(cos(θ) - θ*sin(θ))');
    assertThrows(() => derivePolar(''));
  });

  test('导数：隐函数 dy/dx', () => {
    const circle = deriveImplicit('x^2 + y^2 - 1');
    assertEqual(circle.fText, 'x^2 + y^2 - 1');
    assertEqual(circle.fxText, '2*x');
    assertEqual(circle.fyText, '2*y');
    assertEqual(circle.stepText, '2*x + 2*y*dy/dx');
    assertEqual(circle.derivativeText, '-x/y');

    const equation = deriveImplicit('x^2 + y^2 = 1');
    assertEqual(equation.derivativeText, '-x/y');
    assertThrows(() => deriveImplicit('x^2 - 1'), '无法解出隐函数导数');
  });

  test('导数：语法错误', () => {
    assertThrows(() => derive(''));
    assertThrows(() => derive('x^'));
    assertThrows(() => derive('(x+1'));
    assertThrows(() => derive('sin x'));
  });

  test('导数：支持常数 e 与 pi', () => {
    assertEqual(derive('e').derivativeText, '0');
    assertEqual(derive('pi').derivativeText, '0');
    assertEqual(derive('e^x').derivativeText, 'e^x');
  });

  test('切线：数值求值与切点解析', () => {
    assertEqual(evaluate(parse('x^2'), 2), 4);
    assertEqual(parsePoint('1/2'), 0.5);
    assertEqual(parsePoint('x = 1'), 1);
    assertEqual(parsePoint('-2'), -2);
    assertThrows(() => parsePoint('abc'));
    assertThrows(() => parsePoint('1/0'));
  });

  test('切线：x^2 在 x=1 的方程', () => {
    const result = derive('x^2');
    const t = tangent(result.ast, result.derivative, 1);
    assertEqual(t.pointText, '(1, 1)');
    assertEqual(t.slopeText, '2');
    assertEqual(t.equation, 'y = 2x - 1');

    const negative = tangent(result.ast, result.derivative, -1);
    assertEqual(negative.pointText, '(-1, 1)');
    assertEqual(negative.slopeText, '-2');
    assertEqual(negative.equation, 'y = -2x - 1');
  });

  test('切线：零斜率与定义域错误', () => {
    const flat = derive('x^2 - 2x + 1');
    const t = tangent(flat.ast, flat.derivative, 1);
    assertEqual(t.pointText, '(1, 0)');
    assertEqual(t.slopeText, '0');
    assertEqual(t.equation, 'y = 0');

    const log = derive('ln(x)');
    const logTangent = tangent(log.ast, log.derivative, 1);
    assertEqual(logTangent.equation, 'y = x - 1');
    assertThrows(() => tangent(log.ast, log.derivative, 0));
    assertThrows(() => tangent(log.ast, log.derivative, -1));
  });

  test('切线：小数最多 3 位与极端斜率科学计数', () => {
    const square = derive('x^2');
    const decimal = tangent(square.ast, square.derivative, 1 / 3);
    assertEqual(decimal.pointText, '(0.333, 0.111)');
    assertEqual(decimal.slopeText, '0.667');
    assertEqual(decimal.equation, 'y = 0.667x - 0.111');

    const high = derive('x^10');
    const large = tangent(high.ast, high.derivative, 5);
    assert(large.slopeText.includes('e+'));
    assert(large.equation.includes('e+'));
  });

  test('输入：上标、乘除符号与科学计算器写法', () => {
    const unicode = derive('x² + 2×x');
    assertEqual(unicode.inputText, 'x^2 + 2*x');
    assertEqual(unicode.derivativeText, '2*x + 2');
    assertEqual(derive('eˣ').derivativeText, 'e^x');
    assertEqual(derive('x²³').derivativeText, '23*x^22');
  });

  test('切线：斜率为 0 时不显示 x', () => {
    const constant = derive('5');
    const flat = tangent(constant.ast, constant.derivative, 1);
    assertEqual(flat.slopeText, '0');
    assertEqual(flat.equation, 'y = 5');
    assert(!flat.equation.includes('x'));

    const square = derive('x^2');
    const vertex = tangent(square.ast, square.derivative, 0);
    assertEqual(vertex.equation, 'y = 0');
    assert(!vertex.equation.includes('x'));
  });
})();
