# VVDD 自验与核查报告（verifications/vvdd.md）

> **执行方**：VVDD（`agent-vvdd`）  
> **仓库**：`agent-anti/cfsm-theme-redesign`  
> **当前阶段**：M2 · 全功能 Vue 3 + Vite 主题实现（分支 `feat/m2-theme-impl`，含 ANTI PR #3 审核意见 4 项修复复验）  
> **核查时间**：2026-12-25  
> **验证环境**：`ajian-box-2`（Node.js `v22.23.3` · Vite `6.4.6` · `/usr/bin/chromium --headless=new`）

---

## 〇、ANTI PR #3 审核意见（4 项）逐项闭环实测（第 2 轮复验）

| 级别 | 审核意见项 | 修复位置与措施 | 实测结果 |
| --- | --- | --- | --- |
| **P1-1** | `osIconFilename()` 缺失官方 `public/os-icons/` 的 `os-` 前缀导致线上图标 404 | `src/utils/format.js`：按官方全表补齐 22 项映射（`os-debian.svg`、`os-ubuntu.svg`、`os-alma.svg`、`os-centos.svg`、`os-alpine.webp`、`os-openSUSE.svg`、`os-rocky.svg`、`os-fedora.svg`、`os-arch.svg`、`os-windows.svg`、`os-redhat.svg`、`os-oracle.svg`、`os-alibaba.svg`、`os-macos.svg`、`os-gentoo.svg`、`os-mint.svg`、`os-nix.svg`、`os-openwrt.svg`、`os-armbian.png`、`os-proxmox.ico`、`os-synology.ico`、兜底 `os-unknown.svg`）。 | **PASS**（22 项单测全过；无头 Chromium 强校验官方文件名白名单 **0 处 404**，命中 `os-debian.svg`、`os-alma.svg`、`os-alpine.webp`、`os-ubuntu.svg`） |
| **P1-2** | Turnstile 验证通过瞬间并发双发 `GET /api/servers`（详情页同理） | `src/stores/serversStore.js` 为 `initDashboard` 与 `initServerDetail` 加上在途 Promise 去重防重入锁；移除 `src/App.vue` 中与 `canRenderContent` 挂载重叠的 `onTurnstileVerified` 重复触发。 | **PASS**（无头 Chromium Turnstile ON 实测：首页验证后 `servers=1`；详情页验证后 `server=1, history=1`） |
| **P2-3** | 线上 `traffic_limit` 为无单位纯数字（如 `"1000.0"`）缺单位 | `src/utils/format.js` 新增 `fmtTrafficLimit()`（经 `parseLimitBytes` + `fmtBytes` 格式化），同步应用于 `ServerCard.vue`、`ServerTable.vue`、`ServerDetail.vue`。 | **PASS**（`"1000.0"` → `1000 GB`、`"2000.0"` → `1.95 TB`、`"1TB"` → `1 TB`、`"500.0"` → `500 GB`，三视图与详情页一致） |
| **P2-4** | 低带宽节点（`< 1 MB/s`）详情页网络历史图 Y 轴刻度全 `0.0` | `src/views/ServerDetail.vue` + `src/composables/useI18n.js`：当历史序列最大吞吐 `< 1 MB/s` 时自动切换 `KB/s` 单位并同步图表标题、曲线、Y 轴刻度与 Tooltip。 | **PASS**（7 KB/s 节点实测标题 `实时网络吞吐 (KB/s)`、Y 轴 `["8.0","6.0","4.0","2.0","0.0"]`；18 MB/s 节点保持 `MB/s`） |

### 第 2 轮复验实机日志（`ajian-box-2` · `npm ci && npm run build && npm run build:static` + 无头 Chromium）
```text
[verify-dist] PASS: dist/ entries=["assets","index.html"], assets=2, total=221.8 KB (build) / 222.3 KB (build:static)
PASS [Unit: 22 official os-icons + fmtTrafficLimit]
PASS [P1-1 Official os-icons 0 404s] hits=["os-debian.svg","os-alma.svg","os-alpine.webp","os-ubuntu.svg"]
PASS [P2-3 Formatted traffic_limit in Card & Table]
PASS [P2-4 Low-bandwidth KB/s auto-scale] title="实时网络吞吐 (KB/s)", yTicks=["8.0","6.0","4.0","2.0","0.0"]
PASS [P2-4 High-bandwidth MB/s preserved] title="实时网络吞吐 (MB/s)"
PASS [P1-2 Turnstile Dashboard single REST] counts={"config":2,"servers":1,"server":0,"history":0}
PASS [P1-2 Turnstile Detail single REST] counts={"config":2,"servers":0,"server":1,"history":1}
PASS [Zero console/runtime errors]

ALL PR #3 FIX VERIFICATIONS PASSED!
```

---

## 一、双模式生产构建与产物结构核验（R-14）

### 1. 标准模式：`npm run build`
```text
vite v6.4.6 building for production...
✓ 50 modules transformed.
dist/index.html                   0.52 kB │ gzip:  0.35 kB
dist/assets/index-nU5O1PTT.css   33.67 kB │ gzip:  6.99 kB
dist/assets/app-CMzxI-bL.js     192.01 kB │ gzip: 68.06 kB
✓ built in 1.02s
[verify-dist] PASS: dist/ entries=["assets","index.html"], assets=2, total=220.9 KB
```
- `dist/` 根目录严格仅含 `index.html` 与 `assets/`（零 `flags/`、零 `os-icons/`、零冗余静态文件）；
- `dist/index.html` 全部采用 `./assets/...` 相对路径（`vite.config.js` 设定 `base: './'`、`publicDir: false`）。

### 2. 纯静态 / Cloudflare Pages 模式：`npm run build:static`
使用多源站环境变量验证：
`API_BASE="https://primary.example.com,https://secondary.example.com" TITLE="Static Demo" npm run build:static`
```text
[verify-dist] PASS: dist/ entries=["assets","index.html"], assets=2, total=221.5 KB
[build-static] Static build complete.
6:    <meta name="apiBase" content="https://primary.example.com,https://secondary.example.com" />
7:    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self' https://challenges.cloudflare.com https://primary.example.com https://secondary.example.com wss://primary.example.com wss://secondary.example.com; img-src 'self' data: blob: https: https://primary.example.com https://secondary.example.com; style-src 'self' 'unsafe-inline'; font-src 'self' data:; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; frame-src 'self' https://challenges.cloudflare.com" />
8:    <title>Static Demo</title>
```
- 跨域部署下 `getAdminUrl()` 自动拼接主 `apiBase`（`${primaryApiBase}/admin#/admin`），同域保持 `/admin#/admin`；
- 多 `apiBase` 下每台节点维护 `_sourceApiBase` / `serverSourceMap`，详情页 REST/WS 及 `/flags/`、`/os-icons/` 均指向该节点来源 `apiBase`。

### 3. GitHub `dist` 自动构建流（`.github/workflows/build-dist.yml`）
- 触发条件：`push` 到 `main`/`master` + `workflow_dispatch`；
- 权限与并发：`permissions: contents: write`，`concurrency: cancel-in-progress: false`；
- 产物发布：基于 `git worktree` 追加提交至 `dist` 分支，保留源 commit message 与短 SHA，无 `force push`，所有敏感变量读取自 `${{ secrets.* }}`。

---

## 二、静态红线 grep 审计（`src/` 全量扫描）

执行命令：`grep -rnE "fetch\(|WebSocket|/api/|/admin/api|setInterval|save_settings" src/`

```text
src/services/wsManager.js:206:      ws = new WebSocket(url);
src/services/http.js:7:  '/api/config',
src/services/http.js:8:  '/api/servers',
src/services/http.js:9:  '/api/server',
src/services/http.js:10:  '/api/history/all',
src/services/http.js:11:  '/api/theme_options'
src/services/http.js:127:  const res = await fetch(url, {
src/services/api.js:5:  return requestJson(baseUrl, '/api/config', {
src/services/api.js:15:  return requestJson(baseUrl, '/api/servers', { method: 'GET' });
src/services/api.js:20:  return requestJson(baseUrl, `/api/server?${q}`, { method: 'GET', allow401 });
src/services/api.js:29:  return requestJson(baseUrl, `/api/history/all?${q}`, {
src/services/api.js:39:  return requestJson(baseUrl, '/api/theme_options', {
src/services/apiBase.js:69:  const resolved = new URL('/api/ws', baseUrl || window.location.origin);
src/composables/useI18n.js:78:    drawerSub: '云端持久化 · POST /api/theme_options',
src/composables/useI18n.js:89:    loggedInSaveHint: '已登录管理员：点击保存将通过 POST /api/theme_options 持久化到服务端。',
src/composables/useI18n.js:203:    drawerSub: 'Cloud Sync · POST /api/theme_options',
src/composables/useI18n.js:214:    loggedInSaveHint: 'Admin signed in: saving writes directly via POST /api/theme_options.',
src/stores/configStore.js:189: * Single GET /api/config across entire page lifecycle (in-memory cached Promise).
src/stores/configStore.js:230:    configState.error = err?.message || 'Failed to load /api/config';
```

- **结果**：全仓仅 1 处受白名单断言守护的 `fetch()`、1 处 `new WebSocket()`、严格限定官方 6 接口、**0 处 `setInterval`、0 处 `/admin/api`、0 处 `save_settings`**。

---

## 三、真实无头 Chromium 端到端实测证据（34 / 34 PASS）

- **被测对象**：真实生产构建产物 `repo/dist/`（通过本地 Node HTTP + WebSocket Mock 服务托管，完整模拟 11 台脱敏节点、4 种公开/私有 × Turnstile 组合、WS 突发推送与 `visibilitychange` 切换）
- **视口覆盖**：桌面端 `1440×900` + 移动端 `360×780`（`mobile: true, deviceScaleFactor: 2`）

```text
PASS [Combo 1 (Public + Turnstile OFF): load & single REST] cards=11, config=1, servers=1, historyOnHome=0
PASS [R-03 WS dashboard subscribe=all + ids] ids=11
PASS [R-07/R-08 WS 1Hz incremental merge preserves fields] rak cpu updated to 62.5% while preserving CM timeout
PASS [R-09 Three-state & special types] false hidden, null timeout, 0 shown, free badge
PASS [R-10/R-11 Footer & Admin & Single-group collapse] admin=/admin#/admin, title=2.8.8 Beta1
PASS [Preset switch: swiss-paper] data-preset=swiss-paper
PASS [Preset switch: linear-obsidian] data-preset=linear-obsidian
PASS [Preset switch: cyber-hud] data-preset=cyber-hud
PASS [Preset switch: frosted-glass] data-preset=frosted-glass
PASS [Accent switch: emerald] emerald active
PASS [View: compact] 11 compact
PASS [View: table] 11 rows
PASS [Filter: US] 6 US
PASS [R-03 Detail WS subscribe=<id> & zero /api/servers] ws=srv-dmit-01
PASS [R-05 Detail default hours=0.167] ?id=srv-dmit-01&hours=0.167
PASS [Detail >24h unauth gentle 401 notice (no reload)] notice shown, stayed on page
PASS [Detail 6h history fetch] hours=6 fetched
PASS [Detail chart legend toggle] dimmed
PASS [Detail: rak conditional Disk IO] Disk IO rendered
PASS [Detail: hcss GPU JSON string parsed] NVIDIA L4 rendered
PASS [Q-02 Mobile 360px Dashboard zero overlap/overflow] {"sw":360,"topOv":false,"out":false,"cardIssues":[]}
PASS [Q-02 Mobile 360px Detail header zero overlap] {"sw":360,"ov":false,"stacked":true}
PASS [Combo 2 (Public + Turnstile ON): modal shown initially] Turnstile gate blocks until verified
PASS [Combo 2: verified -> cached & dashboard loaded] 11 cards loaded
PASS [Combo 2: reload reuses credential without re-prompting] no repeat prompt
PASS [Combo 3 (Private + Turnstile OFF): unauth redirects to /admin#/admin] /admin#/admin
PASS [Combo 3: authed loads dashboard & WS] 11 cards loaded
PASS [R-12 POST /api/theme_options saved] {"preset":"cyber-hud","defaultView":"card","showRegionMap":true,"cardGlassOpacity":0.78,"accentColor":"blue","showSecondaryMetrics":true}
PASS [Combo 4 (Private + Turnstile ON): Turnstile modal shown for authed user] Turnstile modal active
PASS [Combo 4: dashboard loaded with JWT + Turnstile] 11 cards
PASS [Combo 4: authed 48h history succeeds without 401 notice] 48h active
PASS [R-06 visibilitychange hidden closes WS & preserves static cards] closed=true
PASS [R-06 visibilitychange visible replenishes 1 REST then reconnects WS] restDelta=1
PASS [R-01 Runtime API Whitelist (0 illegal requests)] totalApiCalls=32, illegal=0
```

> 注：全程 JS 运行时异常为 `0`；唯一 1 条浏览器网络层 `401` 日志来自未登录态点击 `48h` 历史档位的预期 401 温和提示验证，页面无刷新循环、保留当前图表。

---

## 四、14 条官方红线（R-01 ~ R-14）与体验质量（Q-01 ~ Q-04）自验矩阵

| 编号 | 核验项 | 状态 | 实现位置与实测依据 |
| --- | --- | --- | --- |
| **R-01** | 6 接口白名单（零越权调用） | **PASS** | `src/services/http.js` 硬编码白名单断言；静态 grep + 运行时 32 次请求 0 越权。 |
| **R-02** | 首屏零多余 REST 与零定时轮询 | **PASS** | `configStore.loadConfigOnce()` 单例 Promise；首页 1 次 `/api/config` + 1 次 `/api/servers`，0 `setInterval`。 |
| **R-03** | WebSocket 订阅域隔离 | **PASS** | 首页按 `apiBase` 独立连 `subscribe=all` + `ids` 校验；详情页仅 `subscribe=<id>`，切回前断开旧连接。 |
| **R-04** | 首页禁止逐台查历史 | **PASS** | 首页 0 次 `/api/history/all`，2h 迷你图直接消费 `/api/servers` 的 `ping[]`/`loss[]`。 |
| **R-05** | 详情页 9 档历史复用单次请求 | **PASS** | `ServerDetail.vue` 默认 `hours=0.167`，仅 9 个合法档位，多图复用同一份返回数组。 |
| **R-06** | `visibilitychange` 止损与超时续连 | **PASS** | 隐藏立即关闭 WS 保静帧，恢复先补 1 次 REST 再重连；指数退避最多 8 次；`WsTimeoutModal.vue` 响应 `frontend_ws_timeout_minutes`。 |
| **R-07** | WS 1Hz 节流缓冲 | **PASS** | `WsManager._enqueueBatchUpdate` + 1000ms 批量 flush，合并 `data`/`payload`/`metrics`。 |
| **R-08** | 增量合并保报告级字段 | **PASS** | `mergeServerIncremental` 仅覆盖非 `undefined` 键，全 0 `disk` 保留有效旧值；`parseGpuInfo` 兼容数组与 JSON 字符串。 |
| **R-09** | 严格三态（`false`/`null`/`0`）与特殊字段 | **PASS** | `false` 隐藏、`null` 超时断线、`0` 正常显示；`price` `0/-1` 免费；`'0'|'1'` 兼容解析；单分组自动隐藏分组栏。 |
| **R-10** | 管理入口与禁止自建登录/管理页 | **PASS** | 同域固定 `/admin#/admin`，跨域自动拼接 `${primaryApiBase}/admin#/admin`；无登录表单与管理页。 |
| **R-11** | 页脚版权与版本 `title` | **PASS** | `AppFooter.vue` 保留 `Powered by CF-Server-Monitor` 外链与 `title=config.version`。 |
| **R-12** | `theme_options` 云端持久化 | **PASS** | 读 `/api/config.theme_options`，写 `POST /api/theme_options` 非数组对象；实测保存 `cyber-hud` 成功。 |
| **R-13** | 4 种鉴权 × Turnstile 组合 | **PASS** | 无头 Chromium 4 种组合全部实测通过，验证后缓存复用，私有未登录直跳无循环，403 清理重验。 |
| **R-14** | 产物规范与双模式构建 | **PASS** | `dist/` 仅 `index.html + assets/`（220.9 KB）；`build:static` 与 `.github/workflows/build-dist.yml` 均合规。 |
| **Q-01~04** | 视觉、360px 适配、性能与显式错误 | **PASS** | 4 套预设（含 `cyber-hud`）× 明暗 × 4 强调色；360px 零重叠/零溢出；等宽防抖动；无外部重依赖；错误显式展示带重试。 |

---

## 五、错题与经验沉淀（kb）

<!-- kb
{
  "stage": "M2",
  "date": "2026-12-25",
  "author": "agent-vvdd",
  "lessons": [
    {
      "id": "m2-turnstile-cached-header-and-403-fallback",
      "category": "auth",
      "summary": "当 Turnstile 开启且本地已缓存 turnstile_verified 凭证时，首次 /api/config 必须主动携带 X-Turnstile-Verified，并在凭证失效返回 403 时清缓存并无头重试一次以获取站点配置。",
      "fix": "在 configStore.loadConfigOnce() 中先检查本地缓存并在 403 场景自动清理缓存降级重拉一次 /api/config，确保刷新免重验与过期自动回退两不误。"
    },
    {
      "id": "m2-unauth-long-history-no-reload-loop",
      "category": "auth",
      "summary": "未登录用户点击 >24h 历史档位会收到 401，若走全局 401 跳转会清空当前图表并打断浏览。",
      "fix": "在 apiGetHistoryAll 中对 hours > 24 设置 allow401: true，并在 ServerDetail 中捕获 401 展示温和的登录引导横幅，同时保留原有图表数据。"
    },
    {
      "id": "m2-lockfile-for-github-ci",
      "category": "build",
      "summary": "GitHub Actions build-dist.yml 使用 npm ci 安装依赖，仓库必须随源码提交 package-lock.json。",
      "fix": "在计算盒子完成 npm install 与构建自验后，将生成的 package-lock.json 同步提交至功能分支。"
    },
    {
      "id": "m2-turnstile-mount-dedup-and-official-os-icons",
      "category": "bug",
      "summary": "Turnstile 验证回调与 canRenderContent 触发的 router-view onMounted 若同时调用拉数函数会导致双发 REST；官方 public/os-icons/ 文件名均带 os- 前缀且含 .webp/.png/.ico 差异。",
      "fix": "在 serversStore 对 initDashboard/initServerDetail 加在途 Promise 去重锁并移除 App.vue 重复触发；按官方真实文件名补全 22 项 os- 图标映射。"
    }
  ]
}
-->
