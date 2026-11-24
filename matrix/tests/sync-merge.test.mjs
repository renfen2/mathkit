import test from 'node:test';
import assert from 'node:assert/strict';

import '../core/sync-merge.js';
const S = globalThis.SyncMerge;

const item = (id, name, updatedAt, data) => ({
  id, name, rows: (data || [[1]]).length, cols: (data || [[1]])[0].length,
  data: data || [[1]], updatedAt
});
const row = (id, updatedAt, opts) => Object.assign({
  id, room: 'ABC', name: 'C1', rows: 1, cols: 1, data: [[1]], updated_at: updatedAt, deleted: false
}, opts || {});

/* ---------------- 合并规则 ---------------- */

test('远端更新则采用远端', () => {
  const r = S.mergeHistory([item('a', 'C1', 100)], [], [row('a', 200)]);
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].updatedAt, 200);
  assert.equal(r.changed, true);
});

test('本地更新则保留本地', () => {
  const r = S.mergeHistory([item('a', 'C1', 300)], [], [row('a', 200)]);
  assert.equal(r.items[0].updatedAt, 300);
  assert.equal(r.changed, false);
});

test('两边都有不同条目时取并集', () => {
  const r = S.mergeHistory(
    [item('a', 'C1', 100)],
    [],
    [row('b', 150)]
  );
  assert.equal(r.items.length, 2);
  assert.deepEqual(r.items.map(i => i.id).sort(), ['a', 'b']);
});

test('删除墓碑优先于同时间戳的更新', () => {
  const r = S.mergeHistory(
    [item('a', 'C1', 100)],
    [{ id: 'a', deletedAt: 100 }],
    []
  );
  assert.equal(r.items.length, 0);
  assert.equal(r.tombs.length, 1);
});

test('远端删除墓碑会删掉本地条目', () => {
  const r = S.mergeHistory(
    [item('a', 'C1', 100)],
    [],
    [row('a', 200, { deleted: true })]
  );
  assert.equal(r.items.length, 0);
  assert.deepEqual(r.tombs, [{ id: 'a', deletedAt: 200 }]);
  assert.equal(r.changed, true);
});

test('旧墓碑不会删掉更新的条目', () => {
  const r = S.mergeHistory(
    [item('a', 'C1', 500)],
    [{ id: 'a', deletedAt: 100 }],
    []
  );
  assert.equal(r.items.length, 1);
  assert.equal(r.tombs.length, 0);
});

test('空输入不报错', () => {
  const r = S.mergeHistory(null, undefined, null);
  assert.deepEqual(r.items, []);
  assert.deepEqual(r.tombs, []);
  assert.equal(r.changed, false);
});

test('忽略缺少 id 的行', () => {
  const r = S.mergeHistory([{ name: 'x' }], [{ deletedAt: 1 }], [{ name: 'y' }]);
  assert.equal(r.items.length, 0);
  assert.equal(r.tombs.length, 0);
});

/* ---------------- 行 ↔ 条目 ---------------- */

test('item ↔ row 转换', () => {
  const it = item('a', 'C1', 123, [[1, 2], [3, 4]]);
  const r = S.rowFromItem(it, 'ROOM');
  assert.equal(r.room, 'ROOM');
  assert.equal(r.deleted, false);
  assert.deepEqual(r.data, [[1, 2], [3, 4]]);

  const back = S.itemFromRow(r);
  assert.equal(back.id, 'a');
  assert.equal(back.updatedAt, 123);
  assert.deepEqual(back.data, [[1, 2], [3, 4]]);
});

test('删除行转条目返回 null', () => {
  assert.equal(S.itemFromRow(row('a', 1, { deleted: true })), null);
  assert.equal(S.itemFromRow(row('b', 1, { data: [] })), null);
});

/* ---------------- 墓碑裁剪 ---------------- */

test('墓碑只保留最近 200 个', () => {
  const list = Array.from({ length: 250 }, (_, i) => ({ id: 'x' + i, deletedAt: i }));
  const trimmed = S.trimTombstones(list, 200);
  assert.equal(trimmed.length, 200);
  assert.equal(trimmed[0].deletedAt, 249);
});

/* ---------------- 配对码 ---------------- */

test('配对码 6 位、不含易混淆字符', () => {
  const code = S.generatePairCode();
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
});

test('配对码规范化', () => {
  assert.equal(S.normalizeCode('  ab-12 cd '), 'AB12CD');
  assert.equal(S.normalizeCode(null), '');
});
