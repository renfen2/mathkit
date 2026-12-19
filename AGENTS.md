# AGENTS.md —— 数学工具箱（合并版）交接说明

> 写给下一个接手这个项目的 AI。
> 原则来自《走进软件》第 3–4 课时：先有检查再动结构；小步、常跑、能退。

---

## 1. 项目是什么

**数学工具箱 Mathkit**：纯静态、无构建、无后端的数学工具集合，一个门户 + 4 个模块。

- 线上：`https://mathkit.pages.dev/portal.html`
- 本地：双击 `portal.html` 即可（无需服务器）
- 代码：`C:\Users\Lenovo\Documents\deepseek-harness\default-workspace\mathkit`

| 模块 | 路径 | 说明 |
|---|---|---|
| 门户 | `portal.html` | 入口，四张卡片 |
| 线性方程组 | `linear/equation.html` | 精确分数 + RREF + 步骤动画 |
| 矩阵计算与二次型 | `matrix/app.html` | 原「矩阵计算器」，合并为站内子目录 |
| 有限集合运算 | `analysis/set/index.html` | 交并差、关系、幂集、笛卡尔积、Venn |
| 导数与切线 | `analysis/derivative/index.html` | AST 求导、切线、1:1 图像 |
| 动态演示 | `analysis/demos/index.html` | 极限/收敛/面积/级数四段循环动画 |

---

## 2. 结构（三层）

```
mathkit/
  portal.html / index.html        入口
  linear/ equation.html           线性方程组页面
  analysis/set|derivative/        两个分析模块（page / core / plot / css）
  matrix/                         矩阵计算器（独立子应用）
    app.html install.html index.html
    js/  core/  css/  icons/  plugins/
  js/
    core/       fraction.js matrix.js steps.js matrix-ops-adapter.js validate.js render.js
    data/       theme-storage.js        主题持久化（唯一碰 ha-theme 的地方）
    domain/     system-solver.js settings-service.js
    ui/         theme.js portal-tools.js dom.js system-page.js system/*
    app.js portal.js
  css/          tokens.css base.css components.css portal.css system.css tests.css
  tests/        tests.html run.js run-node.mjs *.test.js
  assets/       icon.svg
```

硬规则（和矩阵应用一致）：

- `js/core/*`、`analysis/*-core.js` 是**纯逻辑**，不许出现 `document`、`localStorage`、`fetch`
- 界面层只通过 `MatrixOps`（适配点）和 `HA.SystemSolver` 调逻辑
- 全项目主题变量在 `css/tokens.css`，主题键 `ha-theme`
- 矩阵子应用内部同样分层：`matrix/core/*` 纯逻辑、`matrix/js/data.js` 唯一碰 localStorage

---

## 3. 测试（先有检查）

| 套件 | 命令 | 数量 |
|---|---|---|
| 工具箱（Node CLI） | `node tests/run-node.mjs` | 96 |
| 工具箱（浏览器） | 打开 `tests/tests.html` | 96（同一批） |
| 矩阵逻辑层 | `node matrix/tests/<x>.test.mjs` | 98 |
| 界面回归（一键） | `node _check/regression/run-all.mjs` | 16 项（门户/矩阵/测试页/导数/安装引导/全平台安装页/更新检查/静态资源） |

矩阵 98 项 = matrix 21 + parser 13 + update-check 24 + sync-merge 13 + quadform 14 + exact 5 + history-rules 4 + exact-precision 4。

改动前先跑这两套；改完再跑一遍，全绿才提交。

---

## 3.5 分层收口（本轮重构）

本轮只调整结构、不改行为，新增/调整：

| 文件 | 层 | 职责 |
|---|---|---|
| `js/data/theme-storage.js` | 数据 | 唯一读写 `localStorage['ha-theme']` |
| `js/domain/settings-service.js` | 领域 | 设置读取/写入与默认值（界面不直接碰 Data） |
| `js/ui/portal-tools.js` | 界面 | 门户设置弹窗、检查更新、同步/反馈初始化、SW 注册 |
| `js/portal.js` | 装配 | 只调用 `HA.UI.theme.init()` 与 `HA.UI.PortalTools.init()` |
| `js/ui/theme.js` | 界面 | 改用 `HA.Data.Theme`，不再直接访问 localStorage |

依赖方向：界面 → 领域(`HA.Domain.Settings`) → 数据(`window.Data` / `HA.Data.Theme`)。
新增测试：`tests/theme-storage.test.js`、`tests/settings-service.test.js`（共 5 项，总数 83 → 88）。

## 4. 合并时的“择优”决定（重要）

| 重复部分 | 保留 | 理由 |
|---|---|---|
| 精确显示 | **BigInt 精确十进制**（来自工具箱 Fraction 思路） | 0.1 显示 `1/10` 而不是连分数近似；矩阵 `core/exact.js` 已改用 `exactDecimal`，猜不到再退回连分数 |
| 矩阵运算引擎 | 保留矩阵应用自己的浮点引擎 | 要支持无理数（√2 等）和 10×10，全换 Fraction 会把 √2 变成巨大分数 |
| 消元 / 步骤记录 | 工具箱 `matrix-ops-adapter`（Fraction） | 线性方程组需要精确步骤；矩阵动画仍是自己的步骤模型 |
| 测试运行器 | **Node CLI 为主**（`run-node.mjs`）+ 浏览器页保留 | 命令行才能进自动化；浏览器页方便人看 |
| 主题 / 令牌 | 工具箱 `css/tokens.css` | 变量体系更完整，门户与四模块共用 |
| 入口 | 门户一个（矩阵从外链改站内） | 学生一个链接/一个二维码 |

边界结论：**有理数用 Fraction（工具箱），工程计算用浮点（矩阵）**；不要为了“统一”把 √2 变成 10 位小数分数。

---

## 5. 部署

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File `
  "C:\Users\Lenovo\Documents\deepseek-harness\default-workspace\.deploy-tools\deploy-mathkit.ps1"
```

脚本会：复制 `mathkit` → 排除 `_check`/`.git` → 用矩阵的 BUILD 生成 `matrix/version.json` → 部署到 Pages 项目 `mathkit`。

矩阵子应用也可以单独部署（旧地址仍在线）：`matrix-calc-app.pages.dev` 与 `matrix-calc.pages.dev`。

---

## 6. 已知问题 / 待办

| 优先级 | 事项 |
|---|---|
| 高 | 矩阵子目录的 PWA `manifest.start_url`/`scope` 是相对路径，已可用；若要做「安装到桌面」需单独验证 scope |
| 中 | 矩阵的 APK（在线 TWA / 离线包）仍指向旧域名，尚未改为合并站 |
| 低 | 门户弹窗已抽成 modals.js，改弹窗结构只需改这一处 |
| 低 | 矩阵 `app.js` 仍 925 行，拆分需先补更新检查的回归（本轮尝试后已回滚） |
| 低 | 门户版本号 `V5.6` 硬编码在多处，可集中到 `js/version.js` |

---

## 6.4 门户工具（云同步 / 反馈 / 设置）

门户顶栏右侧三个按钮，复用矩阵模块的实现：

| 按钮 | 复用文件 | 说明 |
|---|---|---|
| ☁ 云同步 | `matrix/js/sync.js` + `core/sync-merge.js` + `core/storage.js` | 自绑定 `#syncBtn/#syncOverlay` |
| ✉ 反馈 | `matrix/js/feedback.js` + `core/feedback-config.js` | 自绑定 `#fbBtn/#fbOverlay` |
| ⚙ 设置 | `js/ui/portal-tools.js` | 主题、默认矩阵输入方式、安装、检查更新、版本 |

- 弹窗 HTML 从 `matrix/app.html` 复制到 `portal.html`，样式在 `css/tools.css`（按门户令牌重写）。
- 设置里的「默认矩阵输入方式」写入矩阵存储 `mc.settings.v1`，矩阵模块进场后生效。
- 「检查更新」读取站点根 `version.json`（部署脚本生成：`{ web, matrix }`）。
- 注意：改矩阵弹窗结构（id/class）时，门户副本要同步，否则绑定失效。

## 6.43 全平台安装（install.html）

- 站点根 `install.html` 是**全平台安装指引**：iPhone(Safari)、安卓 Chrome/Edge、安卓国产浏览器（小米/华为/OPPO/vivo/夸克/UC/QQ/百度）、微信/QQ 内、电脑；
- `js/install-page.js` 按 UA 识别平台并高亮对应卡片（国产浏览器先单独识别，避免被当成 Chrome）；
- 安装引导弹窗（pwa-install.js）不再提供旧 APK 下载，改为跳转该页；
- 门户补了 iOS 的 apple-mobile-web-app meta 与 180px 图标。

## 6.45 门户可安装（PWA）

- `manifest.webmanifest`：start_url `./portal.html`，图标在 `icons/portal-192.png`、`icons/portal-512.png`（由 `assets/icon.svg` 重绘）。
- `sw.js` 在站点根：**只转发、不缓存任何请求**（历史教训：缓存 + Cloudflare 308 会触发 KILLED_BAD_MESSAGE）。
- `js/portal.js` 的 `registerSW()` 只在 https / localhost 注册。
- 矩阵 `matrix/js/app.js` 的 `registerServiceWorker()` 只注销 scope 含 `/matrix/` 的注册，**不要改成注销全部**，否则门户会失去安装能力。
- 「安装到桌面」按钮由 `matrix/js/pwa-install.js` 处理：有 beforeinstallprompt 就直接弹系统框，否则退化为图文引导。

## 6.44 导数页参数

- 参数 = 除 `x`、`e` 外的单个小写字母，上限 `MAX_PARAMS = 4`（`derivative-core.js`）。
- 核心 `collectParams(ast)` 扫描 AST；页面 `buildParamRows()` 动态生成每行控件。
- 求导时参数按常数处理，`derivativeText` 保留字母；`evaluate` 用当前参数值（缺省 1）。
- 改参数功能时同步检查：`MAX_PARAMS`、保留字（x/e）、多参数测试（88 项）。

## 6.45 导数页视图（可平移缩放）

- 视口是 `{ cx, cy, span }`，1:1 比例；`analysis/derivative/derivative-plot.js` 的 `render(svg, ast, tangent, view)` 接收它。
- 页面 `derivative-page.js` 维护 `this.view`：拖拽平移、滚轮/按钮缩放、重置视图。
- 「自动缩放到切点」复选框（`#auto-fit`，默认勾选）：控制 `updateTangent` 是否按切点高度重设 span（上限 `MAX_SPAN`）。
- 取消勾选后保留当前视图；切点超出时绘图只给提示，不自动改视口。
- 改绘图时注意：不要恢复“把 Y 视口平移到切点高度”的旧逻辑。

## 6.5 主题统一（ha-theme 是唯一真源）

- 门户、四个模块、矩阵子应用共用 `localStorage['ha-theme']`（`light`/`dark`）。
- 工具箱页面在 <head> 内联脚本里提前读取，避免闪烁。
- 矩阵子应用通过 `matrix/js/shared-theme.js` 桥接：
  - 三个页面（app/index/install）的 <head> 里最早加载；
  - `app.js / home.js` 初始化时读取共享值覆盖本地设置；
  - 切换主题时写回共享键。
- 新增页面若也要跟随主题：引入 shared-theme.js，并 `SharedTheme.read()/write()`。

## 6.55 共享弹窗模板

- `matrix/js/modals.js` 是云同步 / 反馈 / 设置三个弹窗的唯一来源；
- `portal.html` 与 `matrix/app.html` 只保留 `<div id="modals-root"></div>`，由 modals.js 注入；
- 改弹窗结构只改 modals.js，两个入口自动同步；
- 加载顺序：`modals.js` 必须在 `sync-ui.js` / `portal-tools.js` 之前。

## 6.6 云同步拆分（本轮）

- `matrix/js/sync.js`：状态、配对、Supabase 请求、合并调度（无 DOM）。
- `matrix/js/sync-ui.js`：弹窗绑定与状态渲染，只接收 `snapshot()`。
- 加载顺序：`sync-ui.js` 必须在 `sync.js` 之前（app.html 与 portal.html 都要保持）。
- 改动同步功能前后跑一键回归，确认弹窗仍能打开、状态文字正常。

## 6.7 安卓安装包（整套工具箱）

- 工程：`.deploy-tools/android-mathkit`（WebView 加载 `assets/www`，包名 `pages.mathkit.app`）
- 重新打包：同步 `mathkit` 站点到 `assets/www` → 改 versionName → `gradlew assembleRelease`
- 部署时 `deploy-mathkit.ps1` 会把 APK 复制到站点 `/download/mathkit.apk`
- APK 内 `portal-tools.js` 会自动隐藏「安装到桌面」按钮（host 为 `appassets.androidplatform.net`）
- 签名用 `.deploy-tools/android-offline.keystore`（与矩阵离线版同一套）
- **路径规则**：WebView 拦截 `/assets/www/x` 时，交给 `getAssets().open()` 的必须是 `www/x`
  （assets 根目录就是 assets/；多写一层 assets/ 会全部 not found，v6.5.1 已修）
- 失败兜底：找不到文件返回可点击错误页；主页加载失败自动打开 `https://mathkit.pages.dev/portal.html`
- APK 内 `install-page.js` 会移除「下载安装包」卡片，`portal-tools.js` 隐藏「安装到桌面」

## 6.8 新手引导（首次访问）

- 引擎：`js/onboarding.js`（遮罩 + 高亮框 + 气泡 + 箭头，层级 3000+）；步骤数据在 `js/tours.js`。
- 页面用 `<body data-tour-page="portal|linear|matrix|set|derivative">` 自动匹配；`?notour=1` 可跳过（测试用）。
- 「第一次」判定：`localStorage['ha-tour:<页面>'] === '1'`，按**每台设备/每个浏览器**记；
  清除站点数据或点设置里的「重看新手引导」会重置。
- 门户引导 9 步（顶部四个按钮 + 四个模块卡片）；首次打开设置会追加 `portal-settings` 引导（4 步）。
- 各模块页首次进入自动运行自己的引导（linear/matrix/set/derivative）。
- 修改引导步骤只改 `js/tours.js`；改引擎行为改 `js/onboarding.js`。
- 目标需要先操作才出现的步骤（结果区、函数图像等），在 step.before 里准备数据；目标不可见时引擎会自动跳过，避免气泡贴在左上角。

## 6.9 模块设置入口

- `js/module-settings.js` 在每个模块顶栏注入「⚙ 设置」，面板目前只有「观看本页新手教程」；
- 点击后调用 `Onboarding.start(TOURS[page], page, true)` 强制重播；
- 四个模块页都要在 `onboarding.js` 之后引入该脚本（set/derivative 路径是 `../../js/`）。

## 6.95 首屏轮播与教程入口

- `js/hero-demo.js` + `css/portal.css` 的 `.hero-demo`：首屏 4 个模块小演示轮播（4 秒切换，悬停/后台暂停）；
- 门户设置里的「新手教程」（`portal-tools.js` 的 `tourLinks`）链接到各页 `?tour=1`；
- `onboarding.js` 识别 `?tour=1` 时强制重播；
- 改演示内容改 `hero-demo.js` 的 SLIDES 数组。

## 6.97 缓存与手机端

- 站点根 `_headers`：全部 `Cache-Control: no-cache, must-revalidate`（Cloudflare Pages 生效）；
- `portal-tools.js` 的 `checkVersionOnLoad()`：打开门户自动对比 `version.json`，不同则倒计时刷新；
- APK 的 `assets/www` 必须包含 `version.json`（同步脚本已加入），否则 APK 内「检查更新」会失败；
- APK 内 `startAutoRefresh` 直接返回并提示去网站下载，防止刷新循环；
- 手机端验收尺寸：390×844（无横向溢出、弹窗与气泡在屏内）。

## 6.98 云同步（PythonAnywhere 服务）

- 同步服务与符号计算共用 `https://renfen123.pythonanywhere.com`：
  `GET /api/sync?room=CODE` 拉取、`POST /api/sync` 推送；
- 后端 `wsgi_app.py` 按配对码存 `sync-data/<room>.json`，按 id + updated_at 合并，保留墓碑；
- 前端 `matrix/core/sync-config.js` 的 `endpoint` 指向该地址，`matrix/js/sync.js` 有 endpoint 时走新接口；
- 双浏览器实测：A 绑定 TEST04 推一条历史，B 同码拉取成功；
- 免费实例每月需续期；配对码即房间密钥，不要公开；导出/导入文件仍保留。

## 6.99 动态演示模块（analysis/demos）

- 数据层 `js/data/analysis-demos.js`：四段演示的标题/文案/常数；
- 领域层 `js/domain/analysis-demos-core.js`：`limitState / sequenceState / areaState / seriesState / frameState`，纯函数、可单测；
- 渲染层 `js/ui/analysis-demos-render.js`：`render(id, state)` 输出 SVG，`readout(id, state)` 输出读数；
- 交互层 `js/ui/analysis-demos-page.js`：页签、播放/暂停、进度、可见性暂停；
- 主题层 `css/analysis-demos.css`：只消费 tokens 变量；门户首屏与演示页共用；
- 门户首屏 `js/hero-demo.js` 引用同一渲染层，四段动画每 7 秒轮播；
- 修改演示只动数据层与渲染层，不要把计算写进 UI。

## 6.100 符号计算模块（analysis/calc）

- 前端复制自「数分拓展」的 static（HTML/CSS/JS + 本地 KaTeX），放在 `analysis/calc/`；
- 接口地址：`index.html` 里 `window.CALC_API_BASE`，`app.js` 顶部 `const CALC_API` 读取；
- 后端：PythonAnywhere 上的 `wsgi_app.py` + `server.py`（SymPy），免费实例需每月点续期；
- 门户新增「符号计算」区四张卡片，链接 `analysis/calc/index.html#/limit|sequence|integral|series`；
- 改后端地址只改 `window.CALC_API_BASE`，不需要动页面逻辑。

## 6.101 布局调整（V6.14）

- 独立「动态演示」页已删除，四段动画内嵌到门户 `pdemo-section`（`js/ui/portal-demos.js` + `css/portal-demos.css`）；
- 门户首屏右上角恢复为四张静态示意轮播（`js/hero-demo.js` 不再依赖演示内核）；
- 符号计算四张卡并入「数学分析」区，共 6 张；门户合计 8 个模块；
- `analysis/calc` 打开即进入对应工具（默认函数极限），顶栏有「← 返回门户」，无中间选择页。

## 6.102 计算页设置与教程

- 计算页顶栏由 `js/module-settings.js` 注入「⚙ 设置」，面板含「观看本页新手教程」；
- 教程数据在 `js/tours.js` 的 `calc` 项；页面标记 `data-tour-manual="1"`，不会自动弹出，只从设置里播放；
- 计算页已引入 `onboarding.css` 与 tours/onboarding/module-settings 脚本。

## 6.103 APK 联网更新（V6.20）

- `MainActivity` 启动时请求 `https://mathkit.pages.dev/version.json`，与包内 versionName 比较；
- 发现新版：AlertDialog「发现新版本」→ 立即更新 → DownloadManager 下载 APK → 拉起安装；
- 已声明 `REQUEST_INSTALL_PACKAGES`；Android 8+ 若未允许安装未知应用，会跳设置页；
- 同一个版本只提示一次（SharedPreferences `apk.update.prompted`）；
- 安卓不允许静默安装，最后一步需要用户点「安装」。

## 6.104 安装页 APK 大小

- 部署脚本复制 APK 后把字节数写入根 `version.json` 的 `apkSize`；
- `js/install-page.js` 的 `refreshApkSize()` 读取 `version.json` 并显示 MB（两位小数），失败时回退 HTML 里的静态值；
- 不要用 HEAD 请求取大小（Cloudflare Pages 返回 content-length: 0）。

## 6.105 门户标签切换（V6.25）

- 门户顶部新增「工具 / 动画演示」标签，默认工具；`js/ui/portal-tabs.js` 控制 `[data-portal-panel]` 的 hidden；
- 动画区默认 hidden，点击标签显示；引导的 pdemo 步骤会先切到动画标签，卡片步骤会切回工具；
- 模块卡片的内部分段标签（站内工具/第四步/LIMIT 01 等）已移除。

## 6.106 极限入口合并（V6.26）

- 门户把「函数极限 / 数列极限」合并为一张「极限」卡；点击弹出 `#limitPicker` 圆角选择框，再进入对应 `#/limit` 或 `#/sequence`；
- 门户共 7 张卡（数学分析 5 张）；引导同步去掉数列卡步骤；
- 计算页移除面包屑、INTEGRAL 眉标、符号引擎胶囊、模式胶囊；顶栏「← 返回门户」仍指向 `../../portal.html`；
- 入口选择逻辑在 `js/ui/limit-picker.js`。

## 6.107 极限互跳按钮（V6.27）

- 函数极限页右上角显示「切换到 数列极限」，数列极限页显示「切换到 函数极限」；
- 只在这两个工具页渲染（`limitSwitch(tool)`），不改变返回门户链接。

## 6.108 矩阵工具拆分（V6.28）

- 门户矩阵卡先到 `matrix/tools.html`，再选「矩阵运算」(`app.html?view=ops`) 或「二次型简化」(`app.html?view=quadform`)；
- 视图通过 body class `view-ops` / `view-quadform` 控制：二次型视图隐藏 B 槽、运算区、结果区；运算视图隐藏二次型；
- 两个视图共用同一 `app.html` 与历史存储；顶栏同时有「矩阵工具」「返回门户」；
- 二次型入口带 `notour=1`，避免矩阵新手引导找不到运算按钮。

## 6.109 改名与切换优化（V6.29）

- 门户矩阵卡更名为「矩阵计算」，删除重复描述；
- 矩阵 app 的 37 个底部脚本加 defer，允许并行下载；
- 门户与矩阵页加入 `@view-transition` 轻量淡入淡出；
- 预取会抢占慢网带宽，已移除。

## 6.110 矩阵脚本打包（V6.30）

- `matrix/build-bundle.mjs` 把矩阵页的 33 个脚本合成两个包：`bundle-core.js`（基础/UI/同步/二次型）和 `bundle-anim.js`（运算动画）；
- `app.html` 只引这两个包 + `app.js` + 三个共享脚本，请求数约 12（原 43）；
- 部署脚本和 `sync-apk-assets.mjs` 都会先自动重打包；`node matrix/build-bundle.mjs --check` 可校验是否最新；
- 调试时 bundle 内每个文件带 `//# sourceURL`，源文件仍保留，不要手改 bundle。

## 6.111 移除跨页过渡（V6.31）

- V6.29 的 `@view-transition` 只在门户/矩阵样式里有，目标页没有 opt-in，安卓 WebView 中出现 `ViewTransition opt-in disabled` 并可能中断跳转；
- 已从 `css/portal.css`、`matrix/css/style.css` 移除所有 view-transition 规则，保留 bundle 与 defer；
- 手机触摸模拟验证：门户 → 线性方程组可以正常跳转，控制台无异常。

## 6.112 矩阵名称与符号化简（V6.32）

- 矩阵名称修复：逆/转置提示与动画标签改用自定义名称（`N(slot)`），乘法/求逆动画同步；
- 动画与复制结果使用分数显示（`Format.plainNumber` / `Exact.rationalize`）；
- 含参数矩阵走 `POST /api/compute`（`tool: "matrix"`）；后端 `server.py` 新增 `compute_matrix`，用 SymPy 做精确分式、三角化简、因式分解与提公因式；
- 纯数字矩阵仍走本地计算；符号结果禁止存历史，失败会提示联网；
- **部署提醒**：需要把 `_deploy/calc-pythonanywhere/server.py` 上传到 PythonAnywhere 并 Reload，否则线上含参数矩阵会返回「未知的计算模块」。矩阵结果用字符串显示（`exactHtml` 直接输出）。

## 6.113 参数校验与希腊字母（V6.33）

- 矩阵含参数的格子不再标红，只有明显非法语法（未知函数、括号不配对、悬空运算符）才标红；
- 矩阵/导数参数支持希腊字母（α–ω、Α–Ω）；后端 ALLOWED_CHARS 与变量提取同步放开；
- 矩阵、导数的帮助/教程/门户卡片都注明可以输入参数；
- 后端仍需把 `_deploy/calc-pythonanywhere/server.py` 上传到 PythonAnywhere 才能使用含参数矩阵。

## 6.114 符号矩阵历史（V6.34）

- 历史矩阵存储允许字符串元素，含参数的结果可以「存为历史」，刷新后仍在；
- 符号结果不再禁用保存按钮；错误提示会区分「服务未更新」和网络失败；
- 后端需上传最新 `server.py`（已复制一份到桌面 `server.py`）。

## 6.115 符号结果排版（V6.35）

- 符号结果不再直接输出 `λ^2*(...)/2`；`Format.exprHtml` 将 `/` 渲染为竖式分数、`^2` 渲染为右上角上标，`*` 显示为 `·`；
- 复制仍保持纯文本（`^`、`/`），结构解析失败时回退原文；
- PythonAnywhere 后端已上传最新 `server.py` 并 Reload，线上矩阵符号接口验证通过。

## 6.116 行最简形（V6.37）

- 新增「最简形 A / 最简形 B」按钮：用高斯-约当消元化为行最简形（RREF）；
- `matrix/core/matrix.js` 新增 `rrefSteps`（步骤：swap / scale / add）与 `rref`；
- 新增 `anim-rref.js`：复用秩动画的箭头/舞台，逐步展示交换、倍乘、消元，并高亮主元；
- 含参数矩阵的 RREF 走 `/api/compute` 的 `rrefA/rrefB`，后端已上传并 Reload；
- 矩阵逻辑测试新增 2 项（总数 96 → 98）。

## 6.117 版本更新日志（V6.38）

- 门户顶栏版本标签旁新增「更新日志」按钮，点击打开版本记录弹窗；
- 数据在 `js/data/changelog.js`（45 个版本：V6.38–V6.0、V5.6–V5.0、V4.4），界面在 `js/ui/changelog.js`，样式在 `css/changelog.css`；
- 弹窗支持滚动、关闭按钮、点击遮罩和 Esc 关闭；移动端 390×844 验证无横向溢出；
- 后续发版时把新记录插到 `versions` 数组最前面，并同步页面版本号。

## 6.118 特征值、特征向量与对角化（V6.39）

- 矩阵工具页新增第三个栏目「特征值与对角化」，链接 `app.html?view=eigen`；
- 视图通过 body class `view-eigen` 控制：只显示 A、特征值面板与历史；B、运算、结果、二次型隐藏；
- 后端 `/api/compute` 新增 `eigen`（特征方程、特征值及代数/几何重数、基础解系、P/D/P⁻¹、可对角化判断）与 `traceA`；
- 特征向量通解使用 k₁、k₂…；特征方程与结果复用 `Format.exprHtml`（竖式分数、上标、因式分解/三角化简）；
- 新增专属教程 `matrix-eigen`，进入该视图自动启动，设置里的「观看本页新手教程」可用；
- 特征值计算依赖 PythonAnywhere 符号服务，已上传并验证；错误提示显示在特征值面板内（原结果卡片在 eigen 视图隐藏）。

## 6.119 矩阵幂公式表（V6.40）

- `server.py` 新增 `power-rules.json` 共享公式表（PythonAnywhere 服务器目录），内置 rotation-2x2 与 diagonal，缩放旋转规则在参数矩阵命中并验证后加入；
- `pow` 支持 `lookupOnly:true`：数值矩阵先查表，命中返回公式结果，否则前端本地快速幂；
- 含参数矩阵会走旋转/对角/缩放旋转识别，基础与归纳步骤用 SymPy 验证，通过后写入/更新共享表；数值矩阵不写表；
- 公式表按结构规则去重；设备 B 下次计算读取最新表；
- 前端新增 `hasExactSymbolicInput`，含 `sqrt/sin/cos/π/°` 的幂走符号服务以保留精确根号；
- 动画矩阵单元格的分数也改为竖式（`fmtCellHtml`）。

## 6.120 全角符号校验（V6.41）

- `matrix/js/app.js` 新增 `normalizeCellText`，校验和本地读取前统一全角括号、Unicode 减号、全角运算符、`π`、`°`；
- 修复 `cos（θ）`、`−sin(θ)` 被误判为非法（后端能算但前端标红）；
- 输入框增加 `compositionend` / `blur` 重新校验，避免移动端输入法遗留红框。

## 6.121 长表达式与完整查看（V6.42）

- 新增 `matrix/js/expr-viewer.js`（进入 bundle-core）：统一包装 `.expr-box`，内容超出时横向滑动并在右上角显示 `⤢` 小按钮；
- 点击小按钮弹出完整表达式查看框（`.expr-overlay`，支持横向滚动、关闭按钮、遮罩、Esc）；
- 覆盖矩阵结果、标量结果、特征值面板（特征方程、特征值、特征向量、迹、P/D/P⁻¹）；
- 结果矩阵列宽限制在 64–420px（V6.43），特征值矩阵列宽限制在 48–300px（V6.43），避免长式子撑开布局；
- 注意 body 用 `expr-modal-open`，不要用 `expr-open`（会撞小按钮的 display 样式）。

## 6.122 默认预览宽度（V6.43）

- 矩阵结果格默认宽度：桌面 420px、手机 300px；
- 特征值矩阵默认宽度：桌面 300px、手机 240px；
- 使用 CSS 变量 `--expr-cell-max` / `--eigen-cell-max`，短表达式可完整显示，超宽才出现滑动条和按钮。

## 6.123 手机端顶栏（V6.44）

- 移除 720px 以下隐藏 `.back-button .back-label` 的规则，手机端显示“矩阵工具 / 返回门户”完整文字；
- `.tools` 在手机端宽度 100% 并自动换行，避免顶栏控件互相挤压。

## 6.124 返回门户历史（V6.45）

- 新增 `js/nav-history.js`，加载于门户、矩阵工具/计算/安装、线性、集合、导数、符号计算、安装页与测试页；
- 门户页在 history.state 标记层级 0；站内链接导航时用 sessionStorage 传递下一层级，页面加载后写入 history.state；
- 点击任何指向 `portal.html` 的链接：有门户历史时 `history.go(-层级)` 回到已有门户，不再新增一条门户记录；无法确认时用 `location.replace(门户)`；
- APK `MainActivity` 的 `onBackPressed/onKeyDown` 统一走 `handleBackPressed`：当前页面是 `portal.html` 时直接 `finish()` 退出，不再 `webView.goBack()`；
- 已经在矩阵工具/矩阵计算等页面时，返回键仍正常走 WebView 历史后退。

## 6.125 clean URL 兼容（V6.46）

- Cloudflare Pages 会把 `portal.html` 等自动 308 到 `/portal`、`/matrix/tools`、`/analysis/set/`；
- `nav-history.js` 的层级识别改为 canonical path，同时兼容 `.html`、`/index.html` 和尾部斜杠；
- 线上返回门户历史修复在 clean URL 下同样生效。

## 6.126 分数横线自适应（V6.47）

- `matrix/css/style.css` 的 `.frac` 改为 `align-items: stretch` 并居中文字；
- 分数横线按分子/分母较宽者自动拉长，避免长分母（如 a·d − b·c）横线过短。

## 6.127 行列加减按钮（V6.48）

- `matrix/js/app.js` 在 `.dims` 的每个下拉框外包裹 `.dim-control`，生成 `− / +` 按钮；
- 按钮与下拉框共享 `data-slot`、`data-dim`、`data-delta`，点击调用 `resizeSlot`；
- 到达 1 / 10 边界时按钮 disabled；
- 手机端 32px，桌面 28px。

## 6.128 一行输入载入按钮（V6.49）

- `matrix/app.html` 的 `.slot-foot` 用 `.oneline-row` 包住输入框和 `载入` 按钮；
- 点击按钮调用 `applyOneLine`，原有 Enter 键载入保留；
- 网格模式下整行隐藏；手机端输入框和按钮高度 30px。

## 6.129 一行输入粘贴（V6.50）

- 一行输入的“载入”右侧新增“粘贴”按钮；
- 读取剪贴板后按当前 rows×cols 校验数量，整段不匹配时尝试第一行；
- 只填入输入框，不自动载入；剪贴板读不到时沿用内部 `state.clipText`。

## 6.130 特殊函数知识卡片（V6.51）

- 新增 `js/special-functions.js` 与 `css/special-functions.css`；
- 积分下限增加 `−∞` 按钮（`data-infinity-value="-oo"`），与上限 `∞` 对称；
- 结果/步骤中的 `erf、erfc、erfi、Ei、li、Si、Ci、Shi、Chi、Γ、ζ、W` 等非基本函数会显示 `ƒ 函数名` 知识卡片按钮；
- 计算页用 `attachMath` 按 `[data-tex]` 识别并挂到结果标题、panel、pair 卡片；矩阵结果/特征值用 `attachText`，导数页也用 `attachText`；
- 输入框不主动显示知识卡片按钮；点按钮弹出定义、出现原因、性质卡片。

## 6.131 结构化数学输入（V6.52）

- 新增 `js/math-input.js`（自定义元素 `<math-input>`）与 `css/math-input.css`；
- 输入 `/` 自动生成竖式分数并进入分母；`^` 或 `**` 生成上标并进入指数；
- 点击分子/分母/指数可定位，桌面端右键可跳出当前分数或指数；
- 已接入导数页函数输入框、符号计算表达式输入框、矩阵单元格；
- `value` 返回普通表达式文本，继续兼容原有解析、矩阵校验和计算；
- V6.53 起载入的表达式也会通过轻量解析器自动排成竖式/上标（见 6.132）；新输入时实时结构化；连续 `/` 采用编辑器默认嵌套行为，例如新输入 `a/b/c` 会变成 `a/(b/c)`；
- 导数页键盘按钮通过 `insertKeyButton` 接入结构化输入。

## 6.132 载入表达式自动排版与矩阵性能（V6.53）

- `math-input.js` 新增轻量表达式解析器：载入、示例填充、历史回填和重新渲染时，把包含 `/`、`^`、`**` 的表达式直接显示为竖式和上标；解析失败回退普通文本；
- 解析器按普通运算优先级显示（连续 `/` 的旧文本按左结合解析），新输入仍保持编辑器默认的分母嵌套行为；
- 矩阵 `updateDimHint` 不再每按一次键调用 `readMatrix/effectiveMatrix` 解析整张矩阵，只用 `effectiveDimensions` 判断行列与转置后的可乘性；
- 矩阵单元格固定 66×48（手机 54×44）并保持滚动，避免输入时改变尺寸导致网格重排；
- 性能测试路径：`_check/regression/test-matrix-performance.cjs`。

## 6.133 粘贴自动排版与复制结构（V6.54）

- `math-input.js` 的 `paste` 处理器会对粘贴文本运行同一套表达式解析器，粘贴 `x^2`、`1/2`、`x**3` 等会直接生成上标/分数；
- `copy` / `cut` 处理器把选中的结构序列化为普通表达式文本写入剪贴板，跨输入框粘贴后仍会自动排版；
- 粘贴后会留一个零宽定位点；`_takeOperand` 会越过零宽定位点继续识别前面的文本/分数/上标，保证粘贴后马上输入 `^` 或 `**` 仍正确；
- 回归脚本：`_check/regression/test-math-input-paste.cjs`。

## 6.134 导数页四种求导模式（V6.55）

- 导数页新增模式栏：普通函数、参数方程、极坐标、隐函数；
- 核心 `parse(input, options)` 支持指定的变量集合，变量节点带名字；`deriveRaw(ast, variable)` 可按指定变量求导；
- 新增 `deriveParametric(x(t), y(t))`、`derivePolar(r(θ))`、`deriveImplicit(F(x,y) 或方程)`，支持 `theta` 别名和 `f(x)=`、`y=`、`x=`、`y=`、`r=` 这类带标签输入；
- 参数方程、极坐标、隐函数当前只显示求导公式结果，并隐藏普通函数的图像、切线与参数行；普通函数原功能保留；
- 导数核心测试增加 3 项（93 → 96）；
- 页面回归脚本：`_check/regression/test-derivative-modes.cjs`。

## 6.135 导数结果数学排版与隐函数过程（V6.56）

- `derivative-core.js` 新增 `formatHtml(ast)`，用 `.mi-frac`/ `.mi-sup` 显示竖式分数和上标，乘号显示为 `·`；
- 导数页普通结果和四种模式的结果卡片都改为数学排版；
- 隐函数结果不再展示 `F_x`、`F_y` 卡片，改为先显示“两边对 x 求导”得到的含 `dy/dx` 的方程，再显示解出的 `dy/dx`；
- `deriveImplicit` 返回 `step`/`stepText`，内部仍用 F_x/F_y 辅助计算，但 UI 不展示偏导符号；
- 页面回归脚本：`_check/regression/test-derivative-modes.cjs`（截图会显示竖式和上标）。

## 7. 禁止事项

- 不要删 `matrix/` 下的 `core/`、`js/data.js` 分层规则
- 不要重新启用矩阵应用的 Service Worker（历史上引发过 `KILLED_BAD_MESSAGE`）
- 不要把 `_check`、`.git`、`node_modules` 打包进部署目录
- 不要在没有测试基线的情况下改动 `js/core/fraction.js` 或 `matrix/core/exact.js`
