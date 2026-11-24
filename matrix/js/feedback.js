/* =========================================================
   feedback.js —— 反馈表单（发到 Web3Forms，再转邮件）
   依赖：core/feedback-config.js
   ========================================================= */
(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);

  const TYPE_LABEL = { bug: '问题反馈', idea: '功能建议', other: '其他' };

  let sending = false;

  function cfg() {
    return window.FeedbackConfig || { accessKey: '', endpoint: 'https://api.web3forms.com/submit', subjectPrefix: '[矩阵计算器]' };
  }

  function version() {
    const el = $('#appVer');
    return el ? el.textContent.trim() : 'unknown';
  }

  function platform() {
    return /Electron/i.test(navigator.userAgent) ? '桌面版（Electron）' : '网页版 / 手机 PWA';
  }

  /* 读取当前 A/B 输入（原始文本），用于附带 */
  function readSlotRaw(slot) {
    const inputs = Array.from(document.querySelectorAll(`.grid[data-grid="${slot}"] .cell-input`));
    if (!inputs.length) return null;
    const rows = Number($(`.sel-rows[data-slot="${slot}"]`).value) || 0;
    const cols = Number($(`.sel-cols[data-slot="${slot}"]`).value) || 0;
    if (!rows || !cols) return null;
    const cells = [];
    for (let i = 0; i < rows; i++) {
      const row = [];
      for (let j = 0; j < cols; j++) {
        const el = inputs[i * cols + j];
        row.push(el ? el.value : '');
      }
      cells.push(row);
    }
    return { rows, cols, cells };
  }

  function setMsg(text, kind) {
    const el = $('#fbMsg');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'fb-msg' + (kind ? ' ' + kind : '');
  }

  function open() {
    const overlay = $('#fbOverlay');
    if (!overlay) return;
    overlay.hidden = false;
    setMsg('');
    const key = (cfg().accessKey || '').trim();
    if (!key) {
      setMsg('反馈通道还没配置：请在 core/feedback-config.js 里填入 Web3Forms Access Key。', 'warn');
    }
    const text = $('#fbText');
    if (text) setTimeout(() => text.focus(), 50);
  }

  function close() {
    const overlay = $('#fbOverlay');
    if (overlay) overlay.hidden = true;
  }

  async function submit() {
    if (sending) return;

    const text = ($('#fbText') || {}).value ? $('#fbText').value.trim() : '';
    if (!text) { setMsg('请先写一下要反馈的内容。', 'bad'); return; }

    if (!navigator.onLine) {
      setMsg('当前没有网络，联网后再点发送（内容还在，不会丢）。', 'bad');
      return;
    }

    const conf = cfg();
    const key = (conf.accessKey || '').trim();
    if (!key) {
      setMsg('反馈通道还没配置：请在 core/feedback-config.js 里填入 Web3Forms Access Key。', 'warn');
      return;
    }

    const type = ($('#fbType') || {}).value || 'bug';
    const contact = ($('#fbContact') || {}).value ? $('#fbContact').value.trim() : '';
    const attach = $('#fbAttach') ? $('#fbAttach').checked : false;

    const lines = [
      `【类型】${TYPE_LABEL[type] || type}`,
      `【内容】${text}`,
      `【联系方式】${contact || '未填写'}`,
      `【版本】${version()}`,
      `【平台】${platform()}`,
      `【浏览器】${navigator.userAgent}`,
      `【时间】${new Date().toLocaleString('zh-CN')}`
    ];

    if (attach) {
      try {
        const A = readSlotRaw('A');
        const B = readSlotRaw('B');
        lines.push('【矩阵数据】');
        lines.push('A = ' + JSON.stringify(A));
        lines.push('B = ' + JSON.stringify(B));
      } catch (e) {
        lines.push('【矩阵数据】读取失败');
      }
    } else {
      lines.push('【矩阵数据】未附带');
    }

    const payload = {
      access_key: key,
      subject: `${conf.subjectPrefix || '[矩阵计算器]'}${TYPE_LABEL[type] || type}`,
      from_name: '矩阵计算器反馈',
      message: lines.join('\n'),
      botcheck: false
    };

    sending = true;
    const btn = $('#fbSubmit');
    if (btn) { btn.disabled = true; btn.textContent = '发送中…'; }
    setMsg('');

    try {
      const res = await fetch(conf.endpoint || 'https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && (data.success === true || data.success === 'true')) {
        setMsg('已收到，谢谢！', 'ok');
        setTimeout(close, 1200);
      } else {
        setMsg(`发送失败：${data.message || ('HTTP ' + res.status)}。可以稍后再试。`, 'bad');
      }
    } catch (e) {
      setMsg('发送失败：网络异常。检查网络后再试一次。', 'bad');
    } finally {
      sending = false;
      if (btn) { btn.disabled = false; btn.textContent = '发送'; }
    }
  }

  function init() {
    const overlay = $('#fbOverlay');
    if (!overlay) return;

    const btn = $('#fbBtn');
    if (btn) btn.addEventListener('click', open);
    $('#fbClose').addEventListener('click', close);
    $('#fbCancel').addEventListener('click', close);
    $('#fbSubmit').addEventListener('click', submit);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !overlay.hidden) close();
    });
  }

  window.Feedback = { init, open, close };
})();
