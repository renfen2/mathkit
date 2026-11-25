(function () {
  'use strict';

  const { test, assert, assertEqual } = window.Test;
  const Theme = window.HA.Data.Theme;

  test('主题存储：默认空、写入与读取', () => {
    const store = window.localStorage;
    store.removeItem(Theme.KEY);

    assertEqual(Theme.read(), null);
    assert(Theme.write('light'));
    assertEqual(store.getItem(Theme.KEY), 'light');
    assertEqual(Theme.read(), 'light');

    assert(Theme.write('dark'));
    assertEqual(Theme.read(), 'dark');

    store.removeItem(Theme.KEY);
  });

  test('主题存储：非法输入归一为深色、脏数据读出 null', () => {
    const store = window.localStorage;
    store.removeItem(Theme.KEY);

    Theme.write('purple');
    assertEqual(Theme.read(), 'dark');

    store.setItem(Theme.KEY, 'purple');
    assertEqual(Theme.read(), null);

    store.removeItem(Theme.KEY);
  });
})();
