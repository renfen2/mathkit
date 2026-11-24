/* =========================================================
   sync-merge.js —— 同步合并逻辑（纯函数，可单测）
   规则：按条目比较时间戳，谁新用谁；删除用「墓碑」记录，防止已删数据复活。
   浏览器：<script src="core/sync-merge.js"> → window.SyncMerge
   Node：  require('./core/sync-merge.js')
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SyncMerge = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PRIORITY = { local: 1, remote: 2, tomb: 3 };

  /** 历史条目 → 远端行 */
  function rowFromItem(item, room) {
    return {
      id: item.id,
      room,
      name: item.name,
      rows: item.rows,
      cols: item.cols,
      data: item.data,
      updated_at: Number(item.updatedAt) || 0,
      deleted: false
    };
  }

  /** 墓碑 → 远端行 */
  function rowFromTomb(tomb, room) {
    return {
      id: tomb.id,
      room,
      name: '',
      rows: 0,
      cols: 0,
      data: null,
      updated_at: Number(tomb.deletedAt) || 0,
      deleted: true
    };
  }

  /** 远端行 → 本地历史条目（删除行返回 null） */
  function itemFromRow(row) {
    if (!row || row.deleted) return null;
    if (!Array.isArray(row.data) || !row.data.length) return null;
    return {
      id: String(row.id),
      name: String(row.name || 'C'),
      rows: Number(row.rows) || row.data.length,
      cols: Number(row.cols) || row.data[0].length,
      data: row.data,
      updatedAt: Number(row.updated_at) || 0
    };
  }

  /**
   * 合并本地历史、本地墓碑、远端行。
   * @param {Array} localItems  [{id,name,rows,cols,data,updatedAt}]
   * @param {Array} tombstones  [{id,deletedAt}]
   * @param {Array} remoteRows  [{id,room,name,rows,cols,data,updated_at,deleted}]
   * @returns {{items:Array, tombs:Array, changed:boolean}}
   */
  function mergeHistory(localItems, tombstones, remoteRows) {
    const asArray = (v) => (Array.isArray(v) ? v : []);
    const map = new Map();

    const put = (id, cand) => {
      const key = String(id);
      const prev = map.get(key);
      if (!prev) { map.set(key, cand); return; }
      if (cand.ts > prev.ts) { map.set(key, cand); return; }
      if (cand.ts === prev.ts && PRIORITY[cand.kind] > PRIORITY[prev.kind]) map.set(key, cand);
    };

    asArray(localItems).forEach((it) => {
      if (!it || !it.id) return;
      put(it.id, { ts: Number(it.updatedAt) || 0, kind: 'local', origin: 'local', item: it });
    });

    asArray(tombstones).forEach((t) => {
      if (!t || !t.id) return;
      put(t.id, { ts: Number(t.deletedAt) || 0, kind: 'tomb', origin: 'local', id: String(t.id) });
    });

    asArray(remoteRows).forEach((row) => {
      if (!row || !row.id) return;
      if (row.deleted) {
        put(row.id, { ts: Number(row.updated_at) || 0, kind: 'tomb', origin: 'remote', id: String(row.id) });
      } else {
        const item = itemFromRow(row);
        if (item) put(row.id, { ts: item.updatedAt, kind: 'remote', origin: 'remote', item });
      }
    });

    const items = [];
    const tombs = [];
    let changed = false;

    map.forEach((c) => {
      if (c.origin === 'remote') changed = true;
      if (c.kind === 'tomb') {
        tombs.push({ id: c.id, deletedAt: c.ts });
      } else {
        items.push(c.item);
      }
    });

    items.sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));

    return { items, tombs, changed };
  }

  /** 墓碑只保留最近 N 个，避免无限增长 */
  function trimTombstones(tombstones, max) {
    const limit = max || 200;
    return (Array.isArray(tombstones) ? tombstones : [])
      .slice()
      .sort((a, b) => (Number(b.deletedAt) || 0) - (Number(a.deletedAt) || 0))
      .slice(0, limit);
  }

  /** 生成 6 位配对码（去掉容易混淆的 0/O/1/I） */
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function generatePairCode(random) {
    const rnd = typeof random === 'function' ? random : Math.random;
    let out = '';
    for (let i = 0; i < 6; i++) out += CODE_CHARS[Math.floor(rnd() * CODE_CHARS.length) % CODE_CHARS.length];
    return out;
  }

  /** 规范化配对码：去空格、转大写 */
  function normalizeCode(code) {
    return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  }

  return {
    mergeHistory,
    trimTombstones,
    generatePairCode,
    normalizeCode,
    rowFromItem,
    rowFromTomb,
    itemFromRow,
    PRIORITY
  };
});
