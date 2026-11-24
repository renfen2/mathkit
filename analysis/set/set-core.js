/**
 * 有限集合：纯逻辑层。
 *
 * 只负责解析字符串、去重与格式化，不接触 DOM。
 * 元素以空格分隔，按“原始文本”处理，因此 1、a、x² 都是合法元素。
 */
(function (HA) {
  'use strict';

  const Analysis = HA.Analysis = HA.Analysis || {};

  class SetInputError extends Error {
    constructor(message) {
      super(message);
      this.name = 'SetInputError';
    }
  }

  function normalize(text) {
    return String(text == null ? '' : text)
      .trim()
      .replace(/[｛]/g, '{')
      .replace(/[｝]/g, '}');
  }

  function parseSet(rawText, label = '集合') {
    const text = normalize(rawText);
    if (text === '') return [];

    let body = text;
    const startsWithBrace = body.startsWith('{');
    const endsWithBrace = body.endsWith('}');

    if (startsWithBrace || endsWithBrace) {
      if (!(startsWithBrace && endsWithBrace)) {
        throw new SetInputError(`${label}的大括号不匹配，请同时写 { 和 }。`);
      }
      body = body.slice(1, -1).trim();
      if (body === '') return [];
    }

    const tokens = body.split(/\s+/);
    const elements = [];
    const seen = new Set();

    tokens.forEach((token) => {
      const value = token.trim();

      if (value.includes(',') || value.includes('，')) {
        throw new SetInputError(
          `${label}请使用空格分隔元素，不要使用逗号。`,
        );
      }
      if (value.includes('{') || value.includes('}')) {
        throw new SetInputError(
          `${label}的元素中不能包含大括号：“${value}”。`,
        );
      }

      if (value !== '' && !seen.has(value)) {
        seen.add(value);
        elements.push(value);
      }
    });

    return elements;
  }

  function formatSet(elements) {
    if (elements.length === 0) return '∅';
    return `{${elements.join(', ')}}`;
  }

  function cardinality(elements) {
    return elements.length;
  }

  function intersection(a, b) {
    const bSet = new Set(b);
    return a.filter((value) => bSet.has(value));
  }

  function union(a, b) {
    const seen = new Set();
    const result = [];

    [...a, ...b].forEach((value) => {
      if (!seen.has(value)) {
        seen.add(value);
        result.push(value);
      }
    });

    return result;
  }

  function difference(a, b) {
    const bSet = new Set(b);
    return a.filter((value) => !bSet.has(value));
  }

  function symmetricDifference(a, b) {
    return [...difference(a, b), ...difference(b, a)];
  }

  function isSubset(a, b) {
    const bSet = new Set(b);
    return a.every((value) => bSet.has(value));
  }

  function areEqual(a, b) {
    return isSubset(a, b) && isSubset(b, a);
  }

  function areDisjoint(a, b) {
    return intersection(a, b).length === 0;
  }

  function analyze(a, b) {
    const common = intersection(a, b);

    return {
      intersection: common,
      union: union(a, b),
      difference: difference(a, b),
      symmetricDifference: symmetricDifference(a, b),
      relations: {
        aSubsetB: isSubset(a, b),
        bSubsetA: isSubset(b, a),
        equal: areEqual(a, b),
        disjoint: common.length === 0,
      },
    };
  }

  const POWERSET_LIMIT = 6;

  function canShowPowerset(elements) {
    return elements.length <= POWERSET_LIMIT;
  }

  function powerset(elements) {
    if (!canShowPowerset(elements)) return null;

    const subsets = [];
    const total = 1 << elements.length;

    for (let mask = 0; mask < total; mask += 1) {
      const subset = [];
      for (let index = 0; index < elements.length; index += 1) {
        if (mask & (1 << index)) subset.push(elements[index]);
      }
      subsets.push({ subset, mask });
    }

    subsets.sort((left, right) => (
      left.subset.length - right.subset.length || left.mask - right.mask
    ));

    return subsets.map((item) => item.subset);
  }

  function cartesianProduct(a, b) {
    const pairs = [];

    a.forEach((left) => {
      b.forEach((right) => {
        pairs.push([left, right]);
      });
    });

    return pairs;
  }

  function formatPair(pair) {
    return `(${pair[0]}, ${pair[1]})`;
  }

  Analysis.Sets = Object.freeze({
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
  });
})(window.HA = window.HA || {});
