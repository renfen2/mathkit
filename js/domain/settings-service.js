/**
 * settings-service.js —— 设置服务（领域层）
 *
 * 界面层不直接调用数据层；通过这里读写设置，
 * 顺便把“矩阵模块设置”的默认值收口在一处。
 */
(function (HA) {
  'use strict';

  const DEFAULT_INPUT_MODE = 'oneline';

  function dataLayer() {
    if (typeof window === 'undefined') return null;
    return window.Data && window.Data.settings ? window.Data.settings : null;
  }

  function load() {
    const layer = dataLayer();
    if (!layer) return {};
    try {
      return layer.load() || {};
    } catch (error) {
      return {};
    }
  }

  function save(settings) {
    const layer = dataLayer();
    if (!layer) return false;
    try {
      layer.save(settings);
      return true;
    } catch (error) {
      return false;
    }
  }

  function getInputMode() {
    return load().inputMode || DEFAULT_INPUT_MODE;
  }

  function setInputMode(mode) {
    const settings = load();
    settings.inputMode = mode;
    return save(settings);
  }

  HA.Domain = HA.Domain || {};
  HA.Domain.Settings = Object.freeze({
    DEFAULT_INPUT_MODE,
    load,
    save,
    getInputMode,
    setInputMode,
  });
})(window.HA = window.HA || {});
