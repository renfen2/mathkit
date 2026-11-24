/* =========================================================
   update-check.js —— 版本检查（纯逻辑，不依赖 DOM）
   浏览器：<script src="core/update-check.js"> → window.UpdateCheck
   Node：  const UpdateCheck = require('./core/update-check.js')
   原则：只比较版本号，不逐个检查文件。
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.UpdateCheck = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
const DEFAULT_TIMEOUT_MS = 3000;

/* ========================= 版本号 ========================= */

/** 解析版本号，失败返回 null。支持 "1.2.3"、"v1.2.3"、"1.2.3-beta.1" */
function parseVersion(input) {
  if (typeof input !== 'string') return null;
  const s = input.trim().replace(/^v/i, '');
  const m = s.match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/);
  if (!m) return null;
  return {
    raw: s,
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] ? m[4].split('.') : []
  };
}

/** 比较两个版本号：a>b 返回 1，a<b 返回 -1，相等返回 0。参数可为字符串或 parseVersion 结果 */
function compareVersions(a, b) {
  const pa = typeof a === 'string' ? parseVersion(a) : a;
  const pb = typeof b === 'string' ? parseVersion(b) : b;
  if (!pa || !pb) throw new TypeError('compareVersions: 无效版本号');

  if (pa.major !== pb.major) return pa.major > pb.major ? 1 : -1;
  if (pa.minor !== pb.minor) return pa.minor > pb.minor ? 1 : -1;
  if (pa.patch !== pb.patch) return pa.patch > pb.patch ? 1 : -1;

  const aStable = pa.prerelease.length === 0;
  const bStable = pb.prerelease.length === 0;
  if (aStable && bStable) return 0;
  if (aStable) return 1;          // 正式版 > 预发布
  if (bStable) return -1;

  const len = Math.max(pa.prerelease.length, pb.prerelease.length);
  for (let i = 0; i < len; i++) {
    const x = pa.prerelease[i];
    const y = pb.prerelease[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const nx = /^\d+$/.test(x);
    const ny = /^\d+$/.test(y);
    if (nx && ny) {
      const d = Number(x) - Number(y);
      if (d !== 0) return d > 0 ? 1 : -1;
    } else if (nx) {
      return -1;                  // 数字段 < 字符串段
    } else if (ny) {
      return 1;
    } else if (x !== y) {
      return x > y ? 1 : -1;
    }
  }
  return 0;
}

/* ========================= 数据源 ========================= */

/**
 * 数据源配置：
 *   { type: 'json',           url }                                   自己站点上的清单
 *   { type: 'github-raw',     owner, repo, branch, file }             GitHub 仓库里的 version.json
 *   { type: 'github-release', owner, repo }                           GitHub Releases 最新版
 *   { type: 'gitee-raw',      owner, repo, branch, file }             Gitee 仓库里的 version.json
 *   { type: 'gitee-release',  owner, repo }                           Gitee Releases 最新版
 */
function buildSourceUrl(source, options = {}) {
  if (!source || typeof source !== 'object') return '';
  const { cacheBust = false } = options;
  const bust = cacheBust ? `?t=${Date.now()}` : '';
  const file = source.file || 'version.json';
  const branch = source.branch || (source.type === 'gitee-raw' ? 'master' : 'main');

  switch (source.type) {
    case 'json':
      if (!source.url) return '';
      return source.url + (cacheBust ? (source.url.includes('?') ? '&' : '?') + 't=' + Date.now() : '');
    case 'github-raw':
      if (!source.owner || !source.repo) return '';
      return `https://raw.githubusercontent.com/${source.owner}/${source.repo}/${branch}/${file}${bust}`;
    case 'github-release':
      if (!source.owner || !source.repo) return '';
      return `https://api.github.com/repos/${source.owner}/${source.repo}/releases/latest`;
    case 'gitee-raw':
      if (!source.owner || !source.repo) return '';
      return `https://gitee.com/${source.owner}/${source.repo}/raw/${branch}/${file}${bust}`;
    case 'gitee-release':
      if (!source.owner || !source.repo) return '';
      return `https://gitee.com/api/v5/repos/${source.owner}/${source.repo}/releases/latest`;
    default:
      return '';
  }
}

/** 把不同来源的返回统一成 { version, downloadUrl, notes, publishedAt } */
function normalizeManifest(source, data) {
  if (!data || typeof data !== 'object') return null;

  const version = data.version || data.tag_name || data.tagName || '';
  let downloadUrl = typeof data.downloadUrl === 'string' ? data.downloadUrl : '';

  if (!downloadUrl && Array.isArray(data.assets) && data.assets.length) {
    const asset = data.assets.find(a => a && (a.browser_download_url || a.browser_download_url));
    if (asset) downloadUrl = asset.browser_download_url || '';
  }
  if (!downloadUrl && typeof data.html_url === 'string') downloadUrl = data.html_url;

  const notes = data.notes || data.body || data.description || '';
  const publishedAt = data.publishedAt || data.published_at || data.created_at || '';

  return {
    version: String(version),
    downloadUrl: String(downloadUrl || ''),
    notes: String(notes || ''),
    publishedAt: String(publishedAt || '')
  };
}

/* ========================= 请求 ========================= */

async function fetchJson(url, options = {}) {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, fetchImpl = globalThis.fetch } = options;
  if (typeof fetchImpl !== 'function') return { ok: false, error: '当前环境没有 fetch' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      signal: controller.signal,
      cache: 'no-store',
      headers: { accept: 'application/json' }
    });
    if (!res || !res.ok) return { ok: false, error: `HTTP ${res ? res.status : '?'}` };
    const data = await res.json();
    return { ok: true, data };
  } catch (err) {
    const isAbort = err && (err.name === 'AbortError' || err.code === 'ABORT_ERR');
    return { ok: false, error: isAbort ? '请求超时' : (err && err.message) || '网络错误' };
  } finally {
    clearTimeout(timer);
  }
}

/* ========================= 主接口 ========================= */

/**
 * 检查是否有新版本。
 *
 * @param {Object} options
 * @param {string} options.currentVersion        当前内置版本号（必填）
 * @param {Array}  options.sources               数据源列表，按优先级排列（必填）
 * @param {number} [options.timeoutMs=3000]      单个请求超时
 * @param {'first'|'max'} [options.strategy]     first=第一个成功即用；max=全部查询取最高
 * @param {boolean} [options.cacheBust]          raw 文件加时间戳，绕缓存
 * @param {Function} [options.fetchImpl]         自定义 fetch（测试用）
 *
 * @returns {Promise<{
 *   status: 'update'|'latest'|'error',
 *   currentVersion: string,
 *   remoteVersion?: string,
 *   downloadUrl?: string,
 *   notes?: string,
 *   publishedAt?: string,
 *   source?: Object,
 *   sourceUrl?: string,
 *   reason?: string,
 *   attempts?: Array
 * }>}
 */
async function checkForUpdate(options = {}) {
  const {
    currentVersion,
    sources = [],
    timeoutMs = DEFAULT_TIMEOUT_MS,
    strategy = 'first',
    cacheBust = true,
    fetchImpl
  } = options;

  const current = parseVersion(currentVersion);
  if (!current) {
    return { status: 'error', currentVersion: String(currentVersion || ''), reason: '当前版本号无效' };
  }
  if (!Array.isArray(sources) || sources.length === 0) {
    return { status: 'error', currentVersion: current.raw, reason: '没有配置更新源' };
  }

  const attempts = [];
  const successes = [];

  const runOne = async (source) => {
    const url = buildSourceUrl(source, { cacheBust });
    if (!url) {
      return { ok: false, source, reason: '数据源配置无效（缺少 owner/repo 或 url）' };
    }
    const res = await fetchJson(url, { timeoutMs, fetchImpl });
    if (!res.ok) return { ok: false, source, url, reason: res.error };

    const manifest = normalizeManifest(source, res.data);
    if (!manifest || !manifest.version) {
      return { ok: false, source, url, reason: '清单里没有版本号字段' };
    }
    const parsed = parseVersion(manifest.version);
    if (!parsed) {
      return { ok: false, source, url, reason: `版本号格式不正确：${manifest.version}` };
    }
    return { ok: true, source, url, manifest, parsed };
  };

  if (strategy === 'max') {
    const results = await Promise.all(
      sources.map(s => runOne(s).catch(e => ({ ok: false, source: s, reason: (e && e.message) || '未知错误' })))
    );
    for (const r of results) (r.ok ? successes : attempts).push(r);
  } else {
    for (const source of sources) {
      const r = await runOne(source);
      if (r.ok) { successes.push(r); break; }
      attempts.push(r);
    }
  }

  if (successes.length === 0) {
    return {
      status: 'error',
      currentVersion: current.raw,
      reason: attempts.map(a => `${a.source && a.source.type}: ${a.reason}`).join('；') || '所有更新源都失败',
      attempts
    };
  }

  successes.sort((x, y) => compareVersions(y.parsed, x.parsed));
  const best = successes[0];
  const base = {
    currentVersion: current.raw,
    remoteVersion: best.parsed.raw,
    downloadUrl: best.manifest.downloadUrl,
    notes: best.manifest.notes,
    publishedAt: best.manifest.publishedAt,
    source: best.source,
    sourceUrl: best.url,
    attempts
  };

  return compareVersions(best.parsed, current) > 0
    ? { status: 'update', ...base }
    : { status: 'latest', ...base };
}

/* ========================= 辅助 ========================= */

/** 下载地址只接受 http/https，避免被塞进 javascript: 之类的链接 */
function isSafeDownloadUrl(url) {
  if (typeof url !== 'string' || !url) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch (e) {
    return false;
  }
}

/** 把检查结果格式化成一行给人看的文本（调试用） */
function describeResult(result) {
  if (!result || !result.status) return '无结果';
  if (result.status === 'error') return `检查失败：${result.reason || '未知原因'}`;
  if (result.status === 'latest') return `已是最新版本（${result.currentVersion}）`;
  return `发现新版本 ${result.remoteVersion}（当前 ${result.currentVersion}）`;
}

  return {
    DEFAULT_TIMEOUT_MS,
    parseVersion,
    compareVersions,
    buildSourceUrl,
    normalizeManifest,
    checkForUpdate,
    isSafeDownloadUrl,
    describeResult
  };
});