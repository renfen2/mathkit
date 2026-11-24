(function () {
  'use strict';

  const {
    SetInputError,
    parseSet,
    formatSet,
    cardinality,
    intersection,
    union,
    difference,
    symmetricDifference,
    isSubset,
    areEqual,
    areDisjoint,
    analyze,
    POWERSET_LIMIT,
    canShowPowerset,
    powerset,
    cartesianProduct,
    formatPair,
  } = window.HA.Analysis.Sets;
  const { test, assert, assertEqual, assertThrows } = window.Test;

  test('集合解析：空格分隔与去重', () => {
    const elements = parseSet('1 2 3 a', '集合 A');
    assertEqual(elements.join('|'), '1|2|3|a');
    assertEqual(formatSet(elements), '{1, 2, 3, a}');
    assertEqual(cardinality(elements), 4);
  });

  test('集合解析：大括号、连续空格与首尾空格', () => {
    const elements = parseSet('｛ 1   2  3 ｝', '集合 B');
    assertEqual(elements.join('|'), '1|2|3');
    assertEqual(formatSet(elements), '{1, 2, 3}');
  });

  test('集合解析：重复元素保留首次出现顺序', () => {
    const elements = parseSet('1 2 1 3 2 a a');
    assertEqual(elements.join('|'), '1|2|3|a');
  });

  test('集合解析：空输入与空集合显示为 ∅', () => {
    assertEqual(parseSet('').length, 0);
    assertEqual(parseSet('{}').length, 0);
    assertEqual(parseSet(' { } ').length, 0);
    assertEqual(formatSet(parseSet(' { } ')), '∅');
    assertEqual(cardinality(parseSet('')), 0);
  });

  test('集合解析：元素可以是数字或非数字文本', () => {
    const elements = parseSet('a x² 1');
    assertEqual(elements.join('|'), 'a|x²|1');
    assertEqual(parseSet('a A a').join('|'), 'a|A');
  });

  test('集合解析：逗号分隔会提示改用空格', () => {
    assertThrows(() => parseSet('1,,2'), '连续逗号');
    assertThrows(() => parseSet('1, 2'), '英文逗号');
    assertThrows(() => parseSet('1，2'), '中文逗号');
    assertEqual(parseSet('1   2').join('|'), '1|2');
  });

  test('集合解析：大括号不匹配会报错', () => {
    const error = assertThrows(() => parseSet('{1 2'));
    assert(error instanceof SetInputError);
    assertThrows(() => parseSet('1 2}'));
    assertThrows(() => parseSet('{1 {2}}'));
  });

  test('二元运算：交、并、差与对称差', () => {
    const a = ['1', '2', '3', 'a'];
    const b = ['3', '4', 'a', 'b'];

    assertEqual(intersection(a, b).join('|'), '3|a');
    assertEqual(union(a, b).join('|'), '1|2|3|a|4|b');
    assertEqual(difference(a, b).join('|'), '1|2');
    assertEqual(symmetricDifference(a, b).join('|'), '1|2|4|b');
    assertEqual(formatSet(intersection(a, b)), '{3, a}');
  });

  test('二元运算：空结果与空集输入', () => {
    assertEqual(intersection(['1'], ['2']).length, 0);
    assertEqual(difference(['1', '2'], ['1', '2']).length, 0);
    assertEqual(union([], []).length, 0);
    assertEqual(symmetricDifference([], ['1']).join('|'), '1');
  });

  test('关系判定：包含、相等与互斥', () => {
    const small = ['1', '2'];
    const large = ['1', '2', '3'];

    assert(isSubset(small, large));
    assert(!isSubset(large, small));
    assert(!areEqual(small, large));
    assert(!areDisjoint(small, large));
    assert(areEqual(small, small));
    assert(areDisjoint(['1'], ['2']));
  });

  test('关系判定：空集边界与 analyze 汇总', () => {
    assert(isSubset([], []));
    assert(isSubset([], ['1']));
    assert(areEqual([], []));
    assert(areDisjoint([], ['1']));

    const result = analyze(['1', '2'], ['2', '3']);
    assertEqual(result.intersection.join('|'), '2');
    assertEqual(result.union.join('|'), '1|2|3');
    assertEqual(result.difference.join('|'), '1');
    assertEqual(result.symmetricDifference.join('|'), '1|3');
    assert(result.relations.aSubsetB === false);
    assert(result.relations.bSubsetA === false);
    assert(result.relations.equal === false);
    assert(result.relations.disjoint === false);
  });

  test('幂集：所有子集按大小与原始顺序排列', () => {
    const subsets = powerset(['1', '2']);
    assertEqual(subsets.length, 4);
    assertEqual(subsets.map(formatSet).join('|'), '∅|{1}|{2}|{1, 2}');

    const empty = powerset([]);
    assertEqual(empty.length, 1);
    assertEqual(formatSet(empty[0]), '∅');
  });

  test('幂集：超过 6 个元素不生成', () => {
    const six = ['1', '2', '3', '4', '5', '6'];
    const seven = [...six, '7'];

    assertEqual(POWERSET_LIMIT, 6);
    assert(canShowPowerset(six));
    assertEqual(powerset(six).length, 64);
    assert(!canShowPowerset(seven));
    assertEqual(powerset(seven), null);
  });

  test('笛卡尔积：有序对顺序与空集', () => {
    const pairs = cartesianProduct(['1', '2'], ['a', 'b']);
    assertEqual(pairs.map(formatPair).join('|'), '(1, a)|(1, b)|(2, a)|(2, b)');
    assertEqual(formatPair(['x', 'y']), '(x, y)');
    assertEqual(cartesianProduct([], ['a']).length, 0);
    assertEqual(cartesianProduct(['a'], []).length, 0);
  });
})();
