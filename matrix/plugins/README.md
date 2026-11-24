# 插件接口说明（预留，默认不启用）

> 这一版只预留接口和加载器，**没有内置任何插件**。以后要接别人的模块，按下面的约定做即可，不用改主程序代码。

---

## 一、目录结构

```
plugins/
├── registry.json          插件清单（id + 名称 + 版本）
├── _template/             模板，复制它来写新插件
│   └── index.html
└── <你的插件id>/
    └── index.html         插件的入口页面
```

`registry.json`：

```json
{
  "plugins": [
    { "id": "demo", "name": "示例插件", "version": "1.0.0" }
  ]
}
```

## 二、启用方式

在 `core/plugins-config.js` 里把 id 加进 `enabled`：

```js
enabled: ['demo']
```

主程序里可以用：

```js
MatrixPlugins.list();        // 已启用的插件列表（Promise）
MatrixPlugins.open('demo');  // 打开插件（iframe 沙箱）
MatrixPlugins.close();
```

## 三、通信约定

插件运行在 **iframe 沙箱**里（`sandbox="allow-scripts"`，不放开同源），只能通过 `postMessage` 通信。

| 方向 | 消息 |
|---|---|
| 主程序 → 插件 | `{ type: 'matrix-calc:init', theme, locale, apiVersion }` |
| 主程序 → 插件 | `{ type: 'matrix-calc:theme', theme: 'dark' | 'light' }` |
| 插件 → 主程序 | `{ type: 'matrix-calc:ready', id, name, version }` |

插件需要处理的示例：

```js
window.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type === 'matrix-calc:theme') {
    document.documentElement.dataset.theme = d.theme;
  }
});
```

## 四、数据格式

如果插件要读写矩阵，统一用：

```json
{ "rows": 2, "cols": 2, "data": [[1, 2], [3, 4]] }
```

历史条目：

```json
{ "id": "m...", "name": "C1", "rows": 2, "cols": 2, "data": [[1,2],[3,4]], "updatedAt": 1730000000000 }
```

## 五、安全边界

- 插件**拿不到**主页面的 DOM / localStorage / 变量（iframe 隔离）
- 插件崩溃或卡死**不影响**主程序
- 插件默认**不加载**，只有加入 `enabled` 并调用 `open()` 才启动
- 不要给插件 `allow-same-origin`（否则等于取消隔离）

## 六、以后接别人模块时

1. 对方把页面放进 `plugins/<id>/`
2. 在 `registry.json` 登记、在 `plugins-config.js` 启用
3. 如果对方要读矩阵数据，加一条 `matrix-calc:init` 之外的消息即可（约定好字段）
