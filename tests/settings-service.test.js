(function () {
  'use strict';

  const { test, assert, assertEqual } = window.Test;
  const Settings = window.HA.Domain.Settings;

  function withData(initial) {
    const original = window.Data;
    let current = Object.assign({}, initial);

    window.Data = {
      settings: {
        load: () => Object.assign({}, current),
        save: (settings) => { current = Object.assign({}, settings); },
      },
    };

    return {
      current: () => current,
      restore: () => { window.Data = original; },
    };
  }

  test('设置服务：默认输入方式为 oneline', () => {
    const ctx = withData({});
    try {
      assertEqual(Settings.DEFAULT_INPUT_MODE, 'oneline');
      assertEqual(Settings.getInputMode(), 'oneline');
    } finally {
      ctx.restore();
    }
  });

  test('设置服务：写读一致', () => {
    const ctx = withData({ inputMode: 'grid' });
    try {
      assertEqual(Settings.getInputMode(), 'grid');
      assert(Settings.setInputMode('oneline'));
      assertEqual(Settings.getInputMode(), 'oneline');
      assertEqual(ctx.current().inputMode, 'oneline');
    } finally {
      ctx.restore();
    }
  });

  test('设置服务：没有数据层时安全降级', () => {
    const original = window.Data;
    delete window.Data;
    try {
      assertEqual(Settings.load().inputMode, undefined);
      assertEqual(Settings.getInputMode(), 'oneline');
      assertEqual(Settings.save({}), false);
      assertEqual(Settings.setInputMode('grid'), false);
    } finally {
      window.Data = original;
    }
  });
})();
