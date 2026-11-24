/* =========================================================
   data.js —— 数据层：界面层只通过这里读写数据
   ---------------------------------------------------------
   界面层不该知道底层是 localStorage、IndexedDB 还是云。
   以后换存储方式：只改 js/data.js 和 core/storage.js。
   ========================================================= */
(function (root) {
  'use strict';

  const S = () => root.MatrixStorage;

  const Data = {
    /** 设置 */
    settings: {
      load() { return S().loadSettings(); },
      save(settings) { return S().saveSettings(settings); }
    },

    /** 历史矩阵（列表由界面层持有，这里只做读写与增删改） */
    history: {
      load() { return S().loadHistory(); },
      save(list) { return S().saveHistory(list); },
      push(list, data, name) { return S().pushHistory(list, data, name); },
      rename(list, id, newName) { return S().renameHistory(list, id, newName); },
      remove(list, id) { return S().removeHistory(list, id); },
      max() { return S().HISTORY_MAX; }
    },

    /** 输入槽（A / B） */
    slots: {
      load() { return S().loadSlots(); },
      save(slots) { return S().saveSlots(slots); }
    },

    /** 简版首页的输入槽（独立键） */
    simpleSlots: {
      KEY: 'mc.home.slots.v1',
      load() {
        try { return JSON.parse(localStorage.getItem('mc.home.slots.v1')); }
        catch (e) { return null; }
      },
      save(v) {
        try { localStorage.setItem('mc.home.slots.v1', JSON.stringify(v)); }
        catch (e) { /* 忽略 */ }
      }
    },

    /** 通用键值存取（JSON），给提示、同步状态等小块数据用 */
    local: {
      get(key) {
        try {
          const raw = localStorage.getItem(key);
          return raw ? JSON.parse(raw) : null;
        } catch (e) { return null; }
      },
      set(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 忽略 */ }
      },
      remove(key) {
        try { localStorage.removeItem(key); } catch (e) { /* 忽略 */ }
      }
    },

    /** 配置类（云同步、插件等） */
    raw() { return S(); }
  };

  root.Data = Data;
})(typeof self !== 'undefined' ? self : this);
