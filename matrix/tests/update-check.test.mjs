import test from 'node:test';
import assert from 'node:assert/strict';

import '../core/update-check.js';
const {
  parseVersion,
  compareVersions,
  buildSourceUrl,
  normalizeManifest,
  checkForUpdate,
  isSafeDownloadUrl,
  describeResult
} = globalThis.UpdateCheck;

/* ---------------- 版本号解析 / 比较 ---------------- */

test('parseVersion: 合法格式', () => {
  assert.deepEqual(parseVersion('1.2.3'), { raw: '1.2.3', major: 1, minor: 2, patch: 3, prerelease: [] });
  assert.equal(parseVersion('v1.2.3').major, 1);
  assert.deepEqual(parseVersion('1.2.3-beta.1').prerelease, ['beta', '1']);
  assert.equal(parseVersion('1.2.3+build.5').patch, 3);
});

test('parseVersion: 非法格式返回 null', () => {
  assert.equal(parseVersion('1.2'), null);
  assert.equal(parseVersion('abc'), null);
  assert.equal(parseVersion(''), null);
  assert.equal(parseVersion(123), null);
});

test('compareVersions: 主次修订号', () => {
  assert.equal(compareVersions('1.2.0', '1.1.9'), 1);
  assert.equal(compareVersions('1.2.0', '1.2.0'), 0);
  assert.equal(compareVersions('1.2.0', '1.3.0'), -1);
  assert.equal(compareVersions('v2.0.0', '1.99.99'), 1);
});

test('compareVersions: 预发布低于正式版', () => {
  assert.equal(compareVersions('1.2.3-beta.1', '1.2.3'), -1);
  assert.equal(compareVersions('1.2.3', '1.2.3-beta.9'), 1);
  assert.equal(compareVersions('1.2.3-beta.2', '1.2.3-beta.10'), -1);
});

/* ---------------- 数据源 URL ---------------- */

test('buildSourceUrl: 五种来源', () => {
  assert.equal(
    buildSourceUrl({ type: 'json', url: 'https://x.com/version.json' }),
    'https://x.com/version.json'
  );
  assert.equal(
    buildSourceUrl({ type: 'github-raw', owner: 'me', repo: 'proj' }),
    'https://raw.githubusercontent.com/me/proj/main/version.json'
  );
  assert.equal(
    buildSourceUrl({ type: 'github-release', owner: 'me', repo: 'proj' }),
    'https://api.github.com/repos/me/proj/releases/latest'
  );
  assert.equal(
    buildSourceUrl({ type: 'gitee-raw', owner: 'me', repo: 'proj' }),
    'https://gitee.com/me/proj/raw/master/version.json'
  );
  assert.equal(
    buildSourceUrl({ type: 'gitee-release', owner: 'me', repo: 'proj' }),
    'https://gitee.com/api/v5/repos/me/proj/releases/latest'
  );
});

test('buildSourceUrl: 缺参数返回空串', () => {
  assert.equal(buildSourceUrl({ type: 'github-raw', owner: 'me' }), '');
  assert.equal(buildSourceUrl({ type: 'json' }), '');
  assert.equal(buildSourceUrl(null), '');
});

test('buildSourceUrl: cacheBust 加时间戳', () => {
  const url = buildSourceUrl({ type: 'gitee-raw', owner: 'a', repo: 'b' }, { cacheBust: true });
  assert.match(url, /\?t=\d+$/);
});

/* ---------------- 清单归一化 ---------------- */

test('normalizeManifest: 自有 json 清单', () => {
  const m = normalizeManifest({ type: 'json' }, {
    version: '1.2.0', downloadUrl: 'https://x/dl', notes: '修复', publishedAt: '2026-01-01'
  });
  assert.equal(m.version, '1.2.0');
  assert.equal(m.downloadUrl, 'https://x/dl');
  assert.equal(m.notes, '修复');
});

test('normalizeManifest: GitHub/Gitee Release 的 tag_name 与 assets', () => {
  const m = normalizeManifest({ type: 'github-release' }, {
    tag_name: 'v2.1.0',
    body: '更新说明',
    published_at: '2026-02-02T10:00:00Z',
    assets: [{ name: 'a.zip', browser_download_url: 'https://x/setup.exe' }]
  });
  assert.equal(m.version, 'v2.1.0');
  assert.equal(m.downloadUrl, 'https://x/setup.exe');
  assert.equal(m.notes, '更新说明');
  assert.equal(m.publishedAt, '2026-02-02T10:00:00Z');
});

test('normalizeManifest: 没有 assets 时退回 html_url', () => {
  const m = normalizeManifest({ type: 'gitee-release' }, { tag_name: 'v1.0.1', html_url: 'https://gitee.com/x/y/releases/v1.0.1' });
  assert.equal(m.downloadUrl, 'https://gitee.com/x/y/releases/v1.0.1');
});

/* ---------------- 完整检查流程 ---------------- */

function fakeFetch(table) {
  return async (url, opts) => {
    const key = Object.keys(table).find(k => url.includes(k));
    if (!key) throw new Error('404 Not Found');
    const entry = table[key];
    if (entry === 'timeout') {
      return new Promise((_, reject) => {
        const timer = setTimeout(() => {
          const e = new Error('aborted'); e.name = 'AbortError'; reject(e);
        }, 5);
        if (opts && opts.signal) opts.signal.addEventListener('abort', () => { clearTimeout(timer); const e = new Error('aborted'); e.name = 'AbortError'; reject(e); });
      });
    }
    if (entry instanceof Error) throw entry;
    return { ok: true, status: 200, json: async () => entry };
  };
}

test('checkForUpdate: 发现新版本', async () => {
  const res = await checkForUpdate({
    currentVersion: '1.0.0',
    sources: [{ type: 'gitee-raw', owner: 'me', repo: 'proj' }],
    fetchImpl: fakeFetch({ 'gitee.com': { version: '1.1.0', downloadUrl: 'https://x/dl', notes: '新增秩动画' } })
  });
  assert.equal(res.status, 'update');
  assert.equal(res.currentVersion, '1.0.0');
  assert.equal(res.remoteVersion, '1.1.0');
  assert.equal(res.downloadUrl, 'https://x/dl');
  assert.equal(res.notes, '新增秩动画');
});

test('checkForUpdate: 已是最新', async () => {
  const res = await checkForUpdate({
    currentVersion: '1.1.0',
    sources: [{ type: 'json', url: 'https://x.com/version.json' }],
    fetchImpl: fakeFetch({ 'x.com': { version: '1.1.0' } })
  });
  assert.equal(res.status, 'latest');
});

test('checkForUpdate: 远端比本地旧时不提示', async () => {
  const res = await checkForUpdate({
    currentVersion: '2.0.0',
    sources: [{ type: 'json', url: 'https://x.com/v.json' }],
    fetchImpl: fakeFetch({ 'x.com': { version: '1.9.9' } })
  });
  assert.equal(res.status, 'latest');
});

test('checkForUpdate: first 策略遇到可用源就停', async () => {
  let called = 0;
  const impl = async (url) => {
    called++;
    return { ok: true, status: 200, json: async () => ({ version: '1.0.1', downloadUrl: 'https://x/dl' }) };
  };
  const res = await checkForUpdate({
    currentVersion: '1.0.0',
    sources: [
      { type: 'gitee-raw', owner: 'a', repo: 'b' },
      { type: 'github-raw', owner: 'a', repo: 'b' }
    ],
    fetchImpl: impl
  });
  assert.equal(res.status, 'update');
  assert.equal(called, 1);
});

test('checkForUpdate: max 策略取最高版本', async () => {
  const impl = async (url) => {
    const v = url.includes('gitee.com') ? '1.1.0' : '1.3.0';
    return { ok: true, status: 200, json: async () => ({ version: v, downloadUrl: 'https://x/dl' }) };
  };
  const res = await checkForUpdate({
    currentVersion: '1.0.0',
    strategy: 'max',
    sources: [
      { type: 'gitee-raw', owner: 'a', repo: 'b' },
      { type: 'github-raw', owner: 'a', repo: 'b' }
    ],
    fetchImpl: impl
  });
  assert.equal(res.status, 'update');
  assert.equal(res.remoteVersion, '1.3.0');
});

test('checkForUpdate: 某个源失败后回退到下一个', async () => {
  const res = await checkForUpdate({
    currentVersion: '1.0.0',
    sources: [
      { type: 'gitee-raw', owner: 'a', repo: 'b' },
      { type: 'json', url: 'https://x.com/v.json' }
    ],
    fetchImpl: fakeFetch({ 'x.com': { version: '1.2.0' } })
  });
  assert.equal(res.status, 'update');
  assert.equal(res.remoteVersion, '1.2.0');
  assert.equal(res.attempts.length, 1);
});

test('checkForUpdate: 全部失败返回 error', async () => {
  const res = await checkForUpdate({
    currentVersion: '1.0.0',
    sources: [{ type: 'gitee-raw', owner: 'a', repo: 'b' }],
    fetchImpl: fakeFetch({})
  });
  assert.equal(res.status, 'error');
  assert.match(res.reason, /gitee-raw/);
});

test('checkForUpdate: 请求超时', async () => {
  const res = await checkForUpdate({
    currentVersion: '1.0.0',
    timeoutMs: 15,
    sources: [{ type: 'json', url: 'https://x.com/v.json' }],
    fetchImpl: fakeFetch({ 'x.com': 'timeout' })
  });
  assert.equal(res.status, 'error');
  assert.match(res.reason, /超时/);
});

test('checkForUpdate: 清单缺版本号', async () => {
  const res = await checkForUpdate({
    currentVersion: '1.0.0',
    sources: [{ type: 'json', url: 'https://x.com/v.json' }],
    fetchImpl: fakeFetch({ 'x.com': { downloadUrl: 'https://x/dl' } })
  });
  assert.equal(res.status, 'error');
  assert.match(res.reason, /版本号/);
});

test('checkForUpdate: 远端版本号格式错误', async () => {
  const res = await checkForUpdate({
    currentVersion: '1.0.0',
    sources: [{ type: 'json', url: 'https://x.com/v.json' }],
    fetchImpl: fakeFetch({ 'x.com': { version: 'abc' } })
  });
  assert.equal(res.status, 'error');
  assert.match(res.reason, /格式不正确/);
});

test('checkForUpdate: 当前版本号无效', async () => {
  const res = await checkForUpdate({ currentVersion: 'oops', sources: [{ type: 'json', url: 'x' }] });
  assert.equal(res.status, 'error');
});

test('checkForUpdate: 没有配置更新源', async () => {
  const res = await checkForUpdate({ currentVersion: '1.0.0', sources: [] });
  assert.equal(res.status, 'error');
});

/* ---------------- 辅助函数 ---------------- */

test('isSafeDownloadUrl', () => {
  assert.equal(isSafeDownloadUrl('https://x.com/a.exe'), true);
  assert.equal(isSafeDownloadUrl('http://x.com/a.exe'), true);
  assert.equal(isSafeDownloadUrl('javascript:alert(1)'), false);
  assert.equal(isSafeDownloadUrl('file:///C:/a.exe'), false);
  assert.equal(isSafeDownloadUrl(''), false);
  assert.equal(isSafeDownloadUrl(null), false);
});

test('describeResult', () => {
  assert.match(describeResult({ status: 'update', currentVersion: '1.0.0', remoteVersion: '1.1.0' }), /新版本 1\.1\.0/);
  assert.match(describeResult({ status: 'latest', currentVersion: '1.1.0' }), /最新/);
  assert.match(describeResult({ status: 'error', reason: '超时' }), /超时/);
});
