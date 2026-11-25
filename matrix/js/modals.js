/* =========================================================
   modals.js —— 云同步 / 反馈 / 设置 三个弹窗的唯一模板
   ---------------------------------------------------------
   门户（portal.html）和矩阵子应用（matrix/app.html）都从这里渲染，
   避免复制两份后改一处漏一处。

   用法：页面放 <div id="modals-root"></div>，并在依赖它们的脚本之前引入本文件。
   ========================================================= */
(function () {
  'use strict';

  var HTML = {
  sync: "<div class=\"fb-overlay\" id=\"syncOverlay\" hidden>\r\n  <div class=\"fb-panel\">\r\n    <div class=\"fb-head\">\r\n      <b>云同步</b>\r\n      <button class=\"icon-btn\" id=\"syncClose\" title=\"关闭\">✕</button>\r\n    </div>\r\n    <div class=\"fb-body\">\r\n      <div class=\"sync-status\" id=\"syncStatus\">未开启云同步</div>\r\n      <div class=\"fb-note\" id=\"syncCfgWarn\" hidden>\r\n        云同步服务暂不可用：原后端已下线。可以先用下面的「导出 / 导入同步文件」在两台设备间传递；若要恢复自动同步，请填回 <code>core/sync-config.js</code>。\r\n      </div>\r\n\r\n      <div id=\"syncPairBox\">\r\n        <label class=\"fb-row\">\r\n          <span>配对码（两台设备输同一个码）</span>\r\n          <div class=\"sync-row\">\r\n            <input id=\"syncCodeInput\" type=\"text\" maxlength=\"12\" placeholder=\"例如 AB3K9M\" autocomplete=\"off\">\r\n            <button class=\"btn\" id=\"syncGenBtn\">随机生成</button>\r\n          </div>\r\n        </label>\r\n        <button class=\"btn primary\" id=\"syncBindBtn\">绑定并同步</button>\r\n      </div>\r\n\r\n      <div id=\"syncActiveBox\" hidden>\r\n        <div class=\"fb-row\"><span>当前配对码</span><b id=\"syncCodeShown\"></b></div>\r\n        <div class=\"sync-row\">\r\n          <button class=\"btn primary\" id=\"syncNowBtn\">立即同步</button>\r\n          <button class=\"btn\" id=\"syncUnbindBtn\">解绑</button>\r\n        </div>\r\n      </div>\r\n\r\n      <div class=\"fb-note\">\r\n        配对码相当于“房间号”，两台设备输同一个码即可互通（云同步恢复后有效），请不要公开。\r\n      </div>\r\n    </div>\r\n\n    <div class=\"fb-row\">\n      <span>跨设备传送</span>\n      <div class=\"sync-row\">\n        <button class=\"btn\" id=\"syncExportBtn\">导出同步文件</button>\n        <label class=\"btn\" for=\"syncImportInput\" style=\"cursor:pointer\">导入同步文件</label>\n        <input id=\"syncImportInput\" type=\"file\" accept=\"application/json,.json\" hidden>\n      </div>\n    </div>\n    <div class=\"fb-note\">\n      导出的是当前全部历史矩阵（JSON）；导入会与本地合并，不会覆盖已有记录。\n    </div>\n    <div class=\"fb-foot\">\r\n      <button class=\"btn\" id=\"syncCancel\">关闭</button>\r\n    </div>\r\n  </div>\r\n</div>",
  feedback: "<div class=\"fb-overlay\" id=\"fbOverlay\" hidden>\r\n  <div class=\"fb-panel\">\r\n    <div class=\"fb-head\">\r\n      <b>反馈</b>\r\n      <button class=\"icon-btn\" id=\"fbClose\" title=\"关闭\">✕</button>\r\n    </div>\r\n    <div class=\"fb-body\">\r\n      <label class=\"fb-row\">\r\n        <span>类型</span>\r\n        <select id=\"fbType\">\r\n          <option value=\"bug\">问题反馈</option>\r\n          <option value=\"idea\">功能建议</option>\r\n          <option value=\"other\">其他</option>\r\n        </select>\r\n      </label>\r\n      <label class=\"fb-row\">\r\n        <span>内容 <em>*</em></span>\r\n        <textarea id=\"fbText\" rows=\"5\" placeholder=\"遇到了什么问题，或者想要什么功能\"></textarea>\r\n      </label>\r\n      <label class=\"fb-row\">\r\n        <span>联系方式（选填）</span>\r\n        <input id=\"fbContact\" type=\"text\" placeholder=\"邮箱 / QQ / 微信，方便我回复你\">\r\n      </label>\r\n      <label class=\"fb-check\">\r\n        <input type=\"checkbox\" id=\"fbAttach\"> 附带当前 A、B 矩阵数据（方便复现问题）\r\n      </label>\r\n      <div class=\"fb-note\">内容会直接发送到开发者邮箱，不会上传到公开网页。附带矩阵数据前请确认不含隐私。</div>\r\n      <div class=\"fb-msg\" id=\"fbMsg\"></div>\r\n    </div>\r\n    <div class=\"fb-foot\">\r\n      <button class=\"btn\" id=\"fbCancel\">取消</button>\r\n      <button class=\"btn primary\" id=\"fbSubmit\">发送</button>\r\n    </div>\r\n  </div>\r\n</div>",
  settings: "<div class=\"fb-overlay\" id=\"settingsOverlay\" hidden>\r\n  <div class=\"fb-panel\">\r\n    <div class=\"fb-head\">\r\n      <b>设置</b>\r\n      <button class=\"icon-btn\" id=\"settingsClose\" title=\"关闭\">✕</button>\r\n    </div>\r\n    <div class=\"fb-body\">\r\n      <div class=\"fb-row\">\r\n        <span>主题</span>\r\n        <div class=\"settings-choice\">\r\n          <label class=\"radio\"><input type=\"radio\" name=\"setTheme\" value=\"dark\"> 深色</label>\r\n          <label class=\"radio\"><input type=\"radio\" name=\"setTheme\" value=\"light\"> 浅色</label>\r\n        </div>\r\n      </div>\r\n\r\n      <div class=\"fb-note\">设置会自动保存在本机，下次打开仍然生效。</div>\r\n      <div class=\"settings-install\">\r\n        <button class=\"btn\" data-pwa-install data-label=\"安装到桌面 / 主屏\">安装到桌面 / 主屏</button>\r\n      </div>\r\n      <div class=\"settings-install\">\r\n        <button class=\"btn\" id=\"checkUpdateBtn\">检查更新</button>\r\n        <span class=\"update-hint\" id=\"updateHint\"></span>\r\n      </div>\r\n      <div class=\"fb-note\" id=\"buildInfo\"></div>\r\n    </div>\r\n    <div class=\"fb-foot\">\r\n      <button class=\"btn primary\" id=\"settingsDone\">完成</button>\r\n    </div>\r\n  </div>\r\n</div>"
};;;

  function render() {
    var root = document.getElementById('modals-root');
    if (!root || root.dataset.rendered === '1') return;
    root.innerHTML = HTML.sync + HTML.feedback + HTML.settings;
    root.dataset.rendered = '1';
  }

  function boot() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', render);
    } else {
      render();
    }
  }

  window.AppModals = { render: render, HTML: HTML };
  boot();
})();
