/* =========================================================
   ui-history.js —— 界面层：历史矩阵列表的渲染与交互
   ---------------------------------------------------------
   只负责“把列表画出来 + 把点击转发出去”，
   增删改查与存储都在 app.js / Data 里。
   ========================================================= */
(function (root) {
  'use strict';

  /**
   * @param {HTMLElement} host 列表容器
   * @param {Array} list 历史矩阵
   * @param {Object} opts
   *   countEl   计数元素（显示 n/max）
   *   max       上限
   *   fmt       数值 → 文本
   *   onLoad    (slot, item)
   *   onRename  (item)
   *   onDelete  (item)
   */
  function render(host, list, opts) {
    if (!host) return;
    const o = opts || {};

    if (o.countEl) o.countEl.textContent = `${list.length}/${o.max || 0}`;
    host.innerHTML = '';

    if (!list.length) {
      const p = document.createElement('div');
      p.className = 'history-empty';
      p.textContent = o.emptyText || '还没有历史矩阵。运算后会自动保存用过的矩阵。';
      host.appendChild(p);
      return;
    }

    list.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'history-item';

      /* 标题 + 尺寸 */
      const head = document.createElement('div');
      head.className = 'h-name';
      const name = document.createElement('b');
      name.textContent = item.name;
      name.title = '点击改名';
      name.style.cursor = 'pointer';
      name.addEventListener('click', () => o.onRename && o.onRename(item));
      const size = document.createElement('span');
      size.className = 'h-size';
      size.textContent = `${item.rows}×${item.cols}`;
      head.appendChild(name);
      head.appendChild(size);

      /* 缩略矩阵（最多 3×3） */
      const mini = document.createElement('div');
      mini.className = 'history-mini';
      mini.style.gridTemplateColumns = `repeat(${item.cols}, auto)`;
      const showRows = Math.min(item.rows, 3);
      const showCols = Math.min(item.cols, 3);
      for (let i = 0; i < showRows; i++) {
        for (let j = 0; j < showCols; j++) {
          const sp = document.createElement('span');
          sp.textContent = o.fmt ? o.fmt(item.data[i][j]) : String(item.data[i][j]);
          mini.appendChild(sp);
        }
      }
      if (item.rows > 3 || item.cols > 3) {
        const more = document.createElement('span');
        more.textContent = '…';
        mini.appendChild(more);
      }

      /* 操作按钮 */
      const acts = document.createElement('div');
      acts.className = 'history-acts';
      const btnA = document.createElement('button');
      btnA.className = 'btn';
      btnA.textContent = '→A';
      btnA.addEventListener('click', () => o.onLoad && o.onLoad('A', item));
      const btnB = document.createElement('button');
      btnB.className = 'btn h-load-b';
      btnB.textContent = '→B';
      btnB.addEventListener('click', () => o.onLoad && o.onLoad('B', item));
      const btnDel = document.createElement('button');
      btnDel.className = 'btn h-del';
      btnDel.textContent = '删除';
      btnDel.addEventListener('click', () => o.onDelete && o.onDelete(item));
      acts.appendChild(btnA);
      acts.appendChild(btnB);
      acts.appendChild(btnDel);

      card.appendChild(head);
      card.appendChild(mini);
      card.appendChild(acts);
      host.appendChild(card);
    });
  }

  root.HistoryUI = { render };
})(typeof self !== 'undefined' ? self : this);
