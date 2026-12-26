# M12 验收报告：三网延迟与丢包双栏升级为「近期 X 周期记录型 + 实时数值 + 优秀/高/差三档色彩」（`feat/v3-m12-threenet-history-strip`）

- **目标版本**：`v1.6.0-v3`
- **基准提交**：`main`（`9bf6e773159a4eb74756c55f6ab9c50133d38eb3`）
- **需求来源**：Issue #1 Comment #2825

## 1. 双模式构建与静态红线验收

| 检查项 | 结果 | 详情 |
| --- | --- | --- |
| 默认模式构建 (`npm run build`) | **PASS** | `dist/` 仅含 `["assets", "index.html"]`，`assets=2`（`index.html 0.58 kB`、`index.css 70.90 kB` / gzip `13.51 kB`、`app.js 285.68 kB` / gzip `101.19 kB`），总计 **`348.8 KB`**（`<= 350 KB`，`[verify-dist] PASS`） |
| 静态模式构建 (`API_BASE=https://tz.bdzyq.com npm run build:static`) | **PASS** | `assets=2`，总计 **`349.2 KB`**（`<= 350 KB`，`[verify-dist] PASS`） |
| 禁用 `setInterval` (`grep -rn "setInterval" src/`) | **PASS** | **`0`** 命中 |
| 初始请求红线 | **PASS** | 仅发起 `GET /api/config`、`GET /api/servers`（`1` 次）、`WS /api/ws`；`/api/history/all` = **`0`** 次，全部命中白名单接口 |
| 零控制台/页面异常 | **PASS** | `consoleErrorCount: 0` |

## 2. Headless Chromium CDP E2E 核心功能验收

- **11 节点与混合三档场景**：共渲染 `11` 张卡片、`33` 条延迟历史 SVG（`.v3-lat-history-svg`）与 `33` 条丢包历史 SVG（`.v3-loss-history-svg`）。
- **严格三档去蓝化**：`.v3-card-threenet .status-normal` = **`0`**，`.v3-status-legend .is-normal` = **`0`**；图例统一展示 `优秀 / 高 / 差`（英文 `Good / High / Poor`）。
- **历史丢包尖峰保留**：节点 `HK-BGP-01` 联通当前实时丢包已恢复为 `0.0%`，但丢包历史格条仍清晰保留 `2` 格历史 `danger`（如 `50.0%`）红格，原生 `<title>` 提示完整（如 `06:08 · 联通 · 50.0% · Poor`、`06:43 · 电信 · 42ms · Good`）。
- **超时与稀疏历史兜底**：节点 `US-LAX-02` 联通超时显示红态 `status-danger` 与 `8` 格超时柱；节点 `JP-TYO-Sparse`（4 周期延迟 / 3 周期丢包）自动在左侧补齐 `8` 个延迟空槽与 `9` 个丢包空槽（`data-tier="empty"`），最右侧与实时值对齐。
- **主题抽屉周期切换（`6 / 8 / 12`）**：默认 `12` 周期；点击 `[data-cycles-choice="6"]`、`[data-cycles-choice="8"]`、`[data-cycles-choice="12"]` 后，标题周期徽章与 SVG `<rect>` 数量实时同步为 `6 / 8 / 12`。
- **Mock WebSocket 实时推送**：推送 `batchUpdate`（`HK-BGP-01` 电信 `265ms` / `25.0%`）后，实时数值更新为 `265ms`（`status-danger`）与 `25.0%`（`status-danger`），且最右侧柱/格（`rect.is-latest`）同步切换为 `data-tier="danger"`，完整保留左侧历史窗口。
- **双栏严格行对齐与 6 主题 × 3 视口（18 组合）矩阵**：
  - `maxRowDrift`: **`0 px`**（左右三网延迟与丢包行完全对齐）。
  - 6 主题（`claude-editorial` / `apple-glass` / `google-m3e` × 浅/深）× 3 视口（`1440×900` / `814×900` / `360×800`）= **`18/18 PASS`**：横向溢出 `0`、隐藏历史 SVG `0`、最小字号 `< 12px` 数量 `0`。

---

# M11 验收报告：硬件显示重设计、全量数据真实时保障、地图自适应、全站框体一致化与错位纠偏（`feat/v3-m11-polish-sync-unify`）

- **目标版本**：`v1.5.0-v3`
- **基准提交**：`main`（`4526aca6401179f83a43a0674993e1fd95a4c713`）
- **需求来源**：Issue #1 Comment #2813

## 1. 双模式构建与静态红线验收

| 检查项 | 结果 | 详情 |
| --- | --- | --- |
| 默认模式构建 (`npm run build`) | **PASS** | `dist/` 仅含 `["assets", "index.html"]`，`assets=2`（`index.html 0.58 kB`、`index.css 72.31 kB` / gzip `13.62 kB`、`app.js 283.23 kB` / gzip `100.44 kB`），总计 **`347.8 KB`**（`<= 350 KB`，`[verify-dist] PASS`） |
| 静态模式构建 (`API_BASE=https://tz.bdzyq.com npm run build:static`) | **PASS** | `assets=2`，总计 **`348.2 KB`**（`<= 350 KB`，`[verify-dist] PASS`） |
| 禁用 `setInterval` (`grep -rn "setInterval" src/`) | **PASS** | **`0`** 命中 |
| 零控制台/页面异常 | **PASS** | `consoleErrors: []`，`pageErrors: []` |

## 2. 无头 Chromium CDP E2E 验收结果（`allPassed: true`, `failureCount: 0`）

| 验收维度 | 结果 | 实测指标 |
| --- | --- | --- |
| `network_redlines` | **PASS** | `serversReqCount: 1`，`histAllReqCount: 0`，仅请求白名单端点（`/api/config`、`/api/servers`、`/api/server?id=hk-1`） |
| `ws_realtime_revival_and_matrix` | **PASS** | `wsClientCount: 1`；离线节点 `jp-off` 经 WS `batchUpdate`（仅携带新鲜 `ts`、无 `is_online: true`）自动恢复在线（`jpOffline: true` → `jpOnlineNow: true`），Hero 在线率实时由 `80.0%` 刷新为 `100.0%`；`hk-1` 2h 链路健康矩阵 CT 尾格实时由 `v3-health-cell is-good` 切换为 `v3-health-cell is-danger` |
| `hardware_2x2_gauges` | **PASS** | `quadCount: 4`，`quadRows: 2`，仪表类型完整匹配 `["spectrum-meter", "liquid-tank", "ssd-matrix", "load-dial-bars"]`；CPU `16` 柱、SSD `20` 格、Load `3` 条横向对比柱 |
| `map_full_width` | **PASS** | `1440px`: **`99.7%`**（`730/732px`）；`814px`: **`99.7%`**；`360px`: **`99.3%`**（全视口 `>= 98%`，单侧留白 `<= 2px`） |
| `controls_unification` | **PASS** | `.v3-sort-select` 高度 `36px` 且 `appearance: "none"`；搜索框高度 `36px`；激活态胶囊背景 `rgb(201, 100, 66)`（`var(--accent)`）；`<KineticNumber />` `contain: "layout paint"` |
| `lifecycle_2x2_symmetry` | **PASS** | `data-count="4"` 为 2×2 对称布局；`data-count="3"` 时第 3 项通栏跨列，零孤岛缺口 |
| `server_detail_clean_ws_and_width` | **PASS** | WS 状态胶囊显示干净语义文案（`hasRawSubscribeInText: false`），`title="WS: subscribe=hk-1"`、`data-ws-subscribe="hk-1"` 完整保留；`heroHasGlass: false`；页面内容宽度 `1320px`（处于 `1360px` 统一容器内） |
| `matrix_6themes_3viewports` | **PASS** | 6 主题 × 3 视口（`18/18`）全量通过：`failuresCount: 0`，横向溢出 `<= 0`，最小字号 `>= 12px`，地图宽度占比 `>= 98%` |

---

# M10 验收报告：动态多向拓扑与硬件专属矢量可视化升级（`feat/v3-m10-vector-topology`）

> 对应需求：Issue #1 Comment #2796（`v1.4.0-v3`）  
> 验收环境：Headless Chromium CDP + 本地同源构建与静态构建双模式验证

## 1. 静态红线与双模式构建验收

| 检查项 | 实测结果 | 结论 |
|---|---|---|
| `npm run build`（同源模式） | `dist/` 仅含 `["assets", "index.html"]`，`assets=2`，总计 **`338.6 KB`**（`index.html 0.58 kB`、`index.css 66.90 kB / gzip 12.71 kB`、`app.js 279.20 kB / gzip 99.27 kB`），严格 `<= 340 KB` | **PASS** |
| `API_BASE=https://tz.bdzyq.com npm run build:static` | `assets=2`，总计 **`339.0 KB`**，`[verify-dist] PASS`，严格 `<= 340 KB` | **PASS** |
| `grep -rn "setInterval" src/` | `0` 处命中 | **PASS** |
| R-04 首屏 `/api/history/all` 请求数 | `0` 次 | **PASS** |

## 2. M10 四项核心改造成果实测（Headless Chromium）

| 验收维度 | 实测断言数据 | 结论 |
|---|---|---|
| **1. 全球实景地图与多向双向拓扑** | 11 地区仿真机群（含新增 `IT`/`PL`/`CL`/`BR` 与未知哈希回退 `ZZ`）`pinCount = 11` 无截断；`arcCount = 12`（`fwdCount = 12` / `revCount = 12` 双向流光粒子）；`breathCount = 10`；多机微卫星 `satCount = 2`；悬停 US 弹出 `[data-map-tooltip="true"]`（`美国 · US 3/3 在线 均延迟 126ms` + 节点列表）；WS 推送 `br-new` 上线实时触发 `data-newly-online="true"` 与 `data-radar-burst="true"`（`burstCount = 1`）；单地区模式展示 `[data-single-region-radar="true"]` 且 `arcCount = 0` | **PASS** |
| **2. 4 种硬件专属矢量图 + 4 级语义色** | 卡片完整渲染 `["speedometer", "liquid-tank", "platter-sectors", "load-dial"]` 四形态；Load 下方 3 柱趋势微图 `loadBars = 3`；4 档阈值实测命中 `["status-good", "status-normal", "status-warn", "status-danger"]`；同行等高误差 `quadHeightDiff = 0px`；`<KineticNumber />` 裁切数 `clippedKn = 0` | **PASS** |
| **3. 三网延迟刻度条与 10 格丢包矩阵** | 左右列行对齐垂直漂移 `maxNetDriftPx = 0px`；桌面实测 `latSvgW = 52px`、`lossSvgW = 60px`；重度丢包行命中 `.v3-loss-row.is-loss-warn`；6 主题 × 3 视口（含 `360px` 手机与 Apple Bento 窄卡）全程 `hiddenLat = 0`、`hiddenLoss = 0`（永不隐藏） | **PASS** |
| **4. 在线时长旁到期日期与续费价格** | `.v3-lifecycle-row` 模块顺序严格为 `["uptime", "expire", "price", "reset-day"]`；实测覆盖精确日期 + 剩余天数语义徽章（`60天`/`18天`/`4天`/`已过期`）、`长期 / 未设`、付费+自动续费（`¥35/月 自动续费`）、免费（`免费`）及未定价（`未定价 · 按月`） | **PASS** |
| **5. 6 主题 × 3 视口（18 组合）全量回归** | `claude-editorial` / `apple-glass` / `google-m3e` × `light`/`dark` × `1440/814/360px`：`failures = 0`，全量 `overflow <= 0`、`minFont = 12px`（`>= 12px`）、`consoleErrors = 0`、`pageErrors = 0` | **PASS** |

---

# M9 · 遥测精雕升级（5 阶流量配额、三网左右并列、48h 链路健康矩阵、4 精密仪表集群、实时网速放大）验证报告（@agent-no13lp）

- **分支**：`feat/v3-m9-telemetry-craft`（基于 `main@45fc9686`）
- **对应需求**：Issue #1 Comment #2780（M9 五项核心改造）
- **执行时间**：2026-12-25
- **验证环境**：Linux 算力机（Node.js + Vite 生产构建 + Headless Chromium CDP E2E）

## 1. 双模式构建与红线校验

| 检查项 | 结果 | 详情 |
| --- | --- | --- |
| `npm run build` | PASS | `dist/` 产物 `343.5 KB`（`assets=2`，`index.css 87.41 kB / gzip 15.91 kB`，`app.js 263.76 kB / gzip 94.49 kB`），满足 `<= 350 KB` |
| `API_BASE=https://tz.bdzyq.com npm run build:static` | PASS | `dist/` 产物 `343.9 KB`（`assets=2`），满足 `<= 350 KB` |
| `grep -rn "setInterval" src/` | PASS | `0` 处命中（严格遵守 R-05 单源定时规范） |
| R-04 首屏 `/api/history/all` 零并发 | PASS | 仪表盘挂载请求 `/api/servers` `1` 次、`/api/history/all` `0` 次 |
| 控制台报错 / 页面未捕获异常 | PASS | `consoleErrors: []`，`pageErrors: []` |

## 2. M9 五大核心改造 Headless Chromium E2E 验收

1. **5 阶月流量配额面板（`.v3-quota-panel`）与算法修复**：
   - 修复 `calcMonthlyUsedBytes`（支持 `in/rx/dl/down`、`out/tx/ul/up`、`max`、`total`）与未截断 `getTrafficRatio`；
   - 5 阶语义边界实测通过：
     - `sg-ul`（`traffic_calc_type: "ul"`）：`tier-safe`，`36.0%`，`仅上行 / UL only`，进度条宽 `86.4`；
     - `jp-50`：`tier-50`，`62.0%`，`双向 / Bidir`，进度条宽 `148.8`；
     - `bwg-80`：`tier-80`，`87.7%`，`80% 预警 / 80% Warn`，进度条宽 `210.48`；
     - `us-90`：`tier-90`，`94.4%`，`仅下行 / DL only`，`90% 临界 / 90% Critical`，进度条宽 `226.56`；
     - `hk-100`：`tier-100`，`105.2%`，`取大 / Max dir`，`100% 已耗尽 / 100% Exceeded`，进度条严格夹紧至 `240`（100% 宽度）并启用呼吸动效；
     - `de-unlim`：无限流量节点渲染粗体月累计总量面板；
   - `ServerTable.vue`（4 个配额徽章同步）与 `ServerDetail.vue` 同步 5 阶语义色阶。
2. **三网延迟与丢包左右并列结构（`.v3-threenet-split`）**：
   - 左列（延迟，冷青蓝 + 脉冲图标 + 4 格信号条 + 仅 `ms`）与右列（丢包，暖陶土/琥珀 + 盾牌图标 + 迷你丢包条 + 仅 `%`）严格左右并列；
   - 实测三行垂直漂移 `maxVerticalDrift: 0px`，左列 `latHasPct: false`，右列 `lossHasMs: false`，高丢包红标 `hasHighLossHighlight: true`，超时三态 `hasTimeoutRow: true`。
3. **48 小时链路健康矩阵（三合一红线合规）**：
   - 动态读取后端窗口 `configState.raw?.latency_window?.hours`；卡片 `[2h | 48h]` 按需切换带 `@click.stop` 防冒泡与 5 分钟内存缓存；
   - 公开访客点击 `sg-ul` 48h：`401` 静默拦截，降级回落 24h（`hoursAttr: "24"`，`cellCount: 24`，`emptyCount: 2` 空心虚线格，`hasCapBar: true` 显示「公开上限 24h · 登录解锁 48h ↗」，`stillOnDashboard: true`，`0` 报错）；
   - 授权节点点击 `jp-50` 48h：`hoursAttr: "48"`，`cellCount: 48`，`emptyCount: 16` 未采样空心虚线格，悬停精确时间段提示 `"12-24 02:57–03:57 · 电信 · 45ms · Loss 0.0%"`；
   - `ServerDetail.vue` 复用 `serversState.historyRows` 嵌入链路健康矩阵（`hasHealthMatrix: true`，`detailHistoryDelta: 1`，零额外请求）。
4. **4 精密仪表集群（`.v3-quad-gauges`）**：
   - 240° 底部开口精密仪表盘弧（CPU / RAM 含内圈 Swap / Disk 分段弧 / 新增 Load 居中显示 `load_1` 与 `1m·5m·15m` 副标），融入 4 套 DNA 轻装饰；
   - 桌面 `1440px` 与平板 `814px` 均为单行 4 列（`gaugeRows: 1`），移动端 `360px` 自动切换 2×2 网格（`gaugeRows: 2`）；Compact 与 Table 视图同步补齐 `Load` 指标。
5. **实时下载/上传网速放大与 `openDetail` 修复**：
   - 卡片 `.v3-speed-duo` `21px`（移动端 `17.5px`）、Hero `.v3-hero-speed-duo` `24px`、详情页 `.v3-detail-speed-duo` `21px`；
   - `Dashboard.vue` 的 `openDetail(s)` 兼容字符串 ID 与节点对象，点击 `ServerTable` 行 `bwg-80` 正常跳转至 `/#/server/bwg-80`。

## 3. 三视口与 6 主题矩阵验证

- **三视口零溢出**：`1440px` / `814px` / `360px` 均为 `overflow: 0`，最小可读字号 `minFont: 12px`；
- **6 主题零溢出**：Claude Editorial / Cyber Neon / Glassmorphism / Bento Minimal / Retro CRT / E-Ink 全部 `overflow: 0`。

## 4. PR #9 Review（Issue #1 Comment #2788）3 项定点修复复验

- **双模式构建复验**：`npm run build` `344.7 KB`（`assets=2`）、`API_BASE=https://tz.bdzyq.com npm run build:static` `345.2 KB`（`assets=2`），均通过 `[verify-dist] PASS <= 350 KB`；`setInterval` `0` 命中。
- **[P1-1] 月流量刻度标尺真实比例对齐**：`.v3-quota-ruler` 改为按真实百分比绝对定位（`0%` 靠左、`50%`/`80%`/`90%` 居中、`100%` 靠右），`@container (max-width: 470px)` 优雅隐藏 `90%` 文本并保留 SVG `90%` 刻度线。E2E 实测 `1440px` 下 `50%/80%/90%` 中心分别精确落于 `50.00% / 80.00% / 90.00%`，`搬瓦工 81.9%` 进度条终点 `81.90%` 清晰停在 `80%` 与 `90%` 之间，`maxOverlap: 0`；Bento 窄卡与 `360px` 移动端隐藏 `90%` 后 `maxOverlap: 0`。
- **[P1-2] Bento 非 spotlight 窄卡 4 联仪表盘 2×2 布局**：为 `.v3-server-card` 开启 `container-type: inline-size` 并对 `.v3-bento-grid .v3-server-card:not(.is-spotlight) .v3-quad-gauges` 与 `@container (max-width: 440px)` 切换 `2×2` 网格；实测 Apple Liquid Glass 与 Google M3E 在 `1440px` Bento 窄卡（`421px`）下均为 `gaugeRows: 2`、`overflow: 0`。
- **[P2-3] 公开态 48h 零 401 报错 + 表格视图精修**：`PingSparkline.vue` 引入 `getJwtToken`，未登录态（`!configState.authorized && !getJwtToken()`）点击 `48h` 直接请求 `hours=24` 并展示「公开上限 24h · 登录解锁 48h ↗」（实测 `hours48Calls: 0`、`hours24Calls: 1`，控制台零 401 红字），已登录态保留 `401 -> 24h` 兜底；`ServerTable.vue` 首列加宽至 `min-width: 220px`（实测 `280px`，`搬瓦工`/`dmit`/`HK-V6` 零截断）并为 CPU/RAM 副标补齐 `6px` 间距（实测 `ramGapPx: 6`）。

---

# M8 · V3 精雕升级（出版物级实景地图、延迟/丢包独立分区、重置日与在线时长专属模块、2h 分轨健康矩阵）验证报告（@agent-no13lp）

<!-- kb {"agent": "agent-no13lp", "milestone": "M8-V3-craft-polish", "branch": "feat/v3-m8-craft-polish", "base_sha": "9e1a71eb175ccc6839368e1fcfd080054e90b33c", "status": "PASS", "dist_total_kb": 316.3, "dist_static_total_kb": 316.7, "dist_assets_count": 2, "static_build": "PASS", "setInterval_hits": 0, "missing_i18n_keys": 0, "world_map_land_paths": 35, "world_map_halo_paths": 35, "world_map_ocean_grad": true, "world_map_stipple": true, "world_map_non_black_6_themes": true, "world_map_click_filter": "11->6->11", "decoupled_latency_sections": 11, "decoupled_loss_sections": 11, "latency_has_pct": false, "max_col_misalign_px": 0, "uptime_modules": 11, "reset_calendar_modules": 11, "health_matrices": 11, "health_lanes": 32, "health_cells": 896, "r04_dashboard_history_all_calls": 0, "min_html_font_px": 12, "kinetic_has_0123456789": false, "desktop_1440_overflow": false, "medium_814_overflow": false, "mobile_360_overflow": false, "topbar_collision": false, "console_errors": 0, "page_errors": 0} -->

- **执行环境**：`ajian-box-2` 算力沙箱 + 无头 Chromium（`/usr/bin/chromium --headless=new` + Node 22 CDP）
- **测试基准**：`dist/` 生产构建产物 + 11 节点真实结构 Mock（`US 6 / HK 3 / SG 2`，涵盖健康/高丢包 `50.0%`/近期重启 `<24h`/未配置 `cu: false`/超时 `cm: null`/离线 6 类边界态）
- **日期**：2026-12-25（对应 Issue #1 Comment #2768 · PR #8）

## M8 四大精雕项实测核验

| 升级项 | 实现文件 | 实测输出 | 结论 |
|---|---|---|---|
| **① 出版物级实景世界地图（150°E 居中）** | `src/utils/worldMapData.js` / `HeroStats.vue` / `v3-spatial.css` | 16.7 KB 纯内联 SVG `landPaths=35`（含阿拉斯加/下加州/墨西哥湾/佛罗里达/哈得逊湾/格陵兰/伊比利亚/意大利靴形/斯堪的纳维亚/英伦三岛/马达加斯加/阿拉伯/印度+斯里兰卡/中南+马来半岛/中国沿海+山东/台湾/海南/朝鲜/日本北海道本州九州/菲律宾/印尼/澳洲+新西兰），叠加海洋径向渐变 + `30°` 经纬网 + 下缘经度标尺（`60°E..60°W`）+ 海岸外晕 + 印刷点阵纹理 + 双层柔光海缆 + 磨边标牌（`HK · 3` / `SG · 2` / `US · 5/6`）；6 主题陆地 `fill !== rgb(0, 0, 0)` 全部通过；点击筛选 `11->6->11` | **PASS** |
| **② 三网延迟与三网丢包独立双层分区** | `ServerCard.vue` / `v3-spatial.css` | 11 张卡均独立渲染 `[data-net-section="latency"]`（零 `%` 混入）与 `[data-net-section="loss"]`（语义色丢包值 + 独立 SVG 占比微条），上下列对齐误差 **`0px`**；R-09 `us-4` 联通 `false` 在延迟区、丢包区与健康矩阵同步精准隐藏（`['ct','cm']`） | **PASS** |
| **③ 专属在线时长与日历重置日铭牌区** | `ServerCard.vue` / `useI18n.js` / `v3-spatial.css` | 清理卡片右上角徽章堆（仅留状态标与 `V4·V6`），独立构建 `.v3-lifecycle-row`：`uptime` 脉搏时钟模块（`11/11` 卡，按 `>=24h` / `<24h` / 离线语义着色）、`reset-day` SVG 迷你翻页日历印章（`11/11` 卡，自动计算 `每月 D 日重置` + `距重置 N 天`），并将价格/到期标签统一收纳进右侧 `billing` 胶囊区 | **PASS** |
| **④ 近 2 小时三网分轨健康时序矩阵** | `PingSparkline.vue` / `ServerCard.vue` / `v3-spatial.css` | 彻底替换旧纠缠折线，11 卡渲染 `32` 条独立水平轨道 × `28` 竖格 = `896` 枚语义状态格（绿 `364` / 蓝 `280` / 琥珀 `112` / 红 `28` / 灰镂空 `112`），悬停单格弹出微型提示（如 `联通 · 161ms · Loss 50.0%`）；首页严格 `config=1 / servers=1 / historyAll=0`（严守 R-04） | **PASS** |

## M8 构建、6 主题、字阶与三视口回归

- **双模式构建**：`npm run build` `316.3 KB`、`API_BASE=https://tz.bdzyq.com npm run build:static` `316.7 KB`（`assets=2`，均 `[verify-dist] PASS` ≤ 350 KB）
- **静态红线**：`setInterval=0`，`missing_i18n_keys=0`
- **6 主题陆地填色实测**：`claude-editorial` `rgb(227,222,210)` / `rgb(47,46,42)`；`apple-glass` `rgb(219,229,241)` / `rgb(30,41,59)`；`google-m3e` `rgb(220,230,245)` / `rgb(38,45,61)`
- **字阶与数字稳定**：全页可见 HTML 最小字号 `12px`（`sub12=[]`），`<KineticNumber />` `overflow: hidden` 且零 `0123456789` 泄漏
- **三断点与运行时**：`1440px` / `814px` / `360px` 零横向溢出、顶栏零碰撞、`0 console_errors`、`0 page_errors`

---

# M7 · V3 矢量可视化、太平洋中心真实世界地图与 5 级语义状态色验证报告（@agent-no13lp）

<!-- kb {"agent": "agent-no13lp", "milestone": "M7-V3-vector-map-status", "branch": "feat/v3-vector-map-status", "base_sha": "cb5afddd5d49b5374f0cf41603617597ddb6a371", "status": "PASS", "dist_total_kb": 292.1, "dist_static_total_kb": 292.5, "dist_assets_count": 2, "static_build": "PASS", "setInterval_hits": 0, "missing_i18n_keys": 0, "world_map_land_paths": 22, "world_map_pins": 3, "world_map_click_filter": "11->6->11", "gauges_total_on_11_cards": 33, "signal_bars_svgs": 32, "loss_micro_bars": 32, "sparkline_loss_needles": 103, "semantic_status_unique_colors": 5, "themes_verified": 6, "min_html_font_px": 12, "kinetic_has_0123456789": false, "desktop_1440_overflow": false, "medium_814_overflow": false, "mobile_360_overflow": false, "r04_dashboard_history_all_calls": 0, "console_errors": 0, "page_errors": 0} -->

- **执行环境**：`ajian-box-2` 算力沙箱 + 无头 Chromium（`/usr/bin/chromium --headless=new` + Node 22 CDP）
- **测试基准**：`dist/` 生产构建产物 + 11 节点真实结构 Mock（`US 6 / HK 3 / SG 2`，涵盖健康/警戒/高丢包 `50.0%`/超时 `null`/未配置 `false`/离线 6 类边界态）
- **日期**：2026-12-25（对应 Issue #1 Comment #2749 · PR #7；Review #55 补交对应 Comment #2757）

## 0. PR #7 Review #55 小修补交验收（M7-V3-fix1）

<!-- kb {"agent": "agent-no13lp", "milestone": "M7-V3-fix1", "branch": "feat/v3-vector-map-status", "status": "PASS", "dist_total_kb": 292.3, "dist_static_total_kb": 292.7, "dist_assets_count": 2, "land_path_non_black_6_themes": true, "legend_dots_visible_6_themes": true, "hero_head_side_by_side_1440": true, "hero_head_side_by_side_814": true, "hero_head_side_by_side_360": true, "hero_head_overlap": false, "overflow_1440": false, "overflow_814": false, "overflow_360": false, "console_errors": 0, "page_errors": 0} -->

针对 PR #7 Review #55（Issue #1 Comment #2757）指出的两处 CSS 遗漏已在 `src/styles/v3-spatial.css` 原分支补交修复，并在 `ajian-box-2` 重新完成双模式构建与无头 Chromium CDP 实测验证：

1. **[P1-1] 世界地图大陆填色与海岸线描边 + 状态图例色点**
   - 修复：为 `.v3-land-path` 补齐 `fill: var(--map-land); stroke: var(--map-coast); stroke-width: 0.9; stroke-linejoin: round;`，为 `.v3-legend-dot` 补齐 `background: currentColor;`。
   - 6 主题实测硬断言（`getComputedStyle(document.querySelector('.v3-land-path')).fill !== 'rgb(0, 0, 0)'` 全部 **PASS**）：
     - `claude-editorial` / `light`：`fill=rgb(227, 222, 210)` (`#e3ded2`)，`stroke=rgb(203, 196, 181)` (`#cbc4b5`)，`stroke-width=0.9px`，4 枚图例点全部可见
     - `claude-editorial` / `dark`：`fill=rgb(45, 44, 40)` (`#2d2c28`)，`stroke=rgb(70, 68, 61)` (`#46443d`)，`stroke-width=0.9px`，4 枚图例点全部可见
     - `apple-glass` / `light`：`fill=rgb(219, 229, 241)` (`#dbe5f1`)，`stroke=rgb(184, 201, 220)` (`#b8c9dc`)，`stroke-width=0.9px`，4 枚图例点全部可见
     - `apple-glass` / `dark`：`fill=rgb(30, 41, 59)` (`#1e293b`)，`stroke=rgb(51, 65, 85)` (`#334155`)，`stroke-width=0.9px`，4 枚图例点全部可见
     - `google-m3e` / `light`：`fill=rgb(220, 230, 245)` (`#dce6f5`)，`stroke=rgb(185, 201, 226)` (`#b9c9e2`)，`stroke-width=0.9px`，4 枚图例点全部可见
     - `google-m3e` / `dark`：`fill=rgb(38, 45, 61)` (`#262d3d`)，`stroke=rgb(61, 72, 95)` (`#3d485f`)，`stroke-width=0.9px`，4 枚图例点全部可见
2. **[P2-2] Hero 在线率 `100%` 圆环左右并排对齐**
   - 修复：新增 `.v3-hero-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; }`、`.v3-hero-copy { min-width: 0; flex: 1; }`，并在 `@media (max-width: 480px)` 下收紧 `.v3-hero-head { gap: 10px; }`。
   - 三视口几何实测（零重叠、零溢出，全部 **PASS**）：
     - `1440×900`：`display=flex`，`copy=[88..748, w=661]`，`ring=[764..832, w=68]`，`gap=16px`，`sideBySide=true`，`overlap=false`，`overflowX<=0`
     - `814×900`：`display=flex`，`copy=[65..650, w=585]`，`ring=[666..734, w=68]`，`gap=16px`，`sideBySide=true`，`overlap=false`，`overflowX<=0`
     - `360×800`：`display=flex`，`copy=[41..251, w=210]`，`ring=[261..319, w=58]`，`gap=10px`，`sideBySide=true`，`overlap=false`，`overflowX=0`
3. **构建与运行时回归**
   - `npm run build`：`[verify-dist] PASS`，`assets=2`，`total=292.3 KB`（≤ 350 KB）
   - `API_BASE=https://tz.bdzyq.com npm run build:static`：`[verify-dist] PASS`，`assets=2`，`total=292.7 KB`（≤ 350 KB）
   - `console_errors=0`，`page_errors=0`

## 1. M7 四大核心体验升级实测核验

| 升级项 | 实现文件 | 实测输出 | 结论 |
|---|---|---|---|
| **① 三网直观信号格 + 丢包微进度条 + 2h 丢包脉冲针** | `ServerCard.vue` / `PingSparkline.vue` / `statusColor.js` | 11 节点渲染 `signalSvgs=32`（`us-4` 联通 `false` 精确隐藏 `33-1=32`）、`lossBarSvgs=32`、2h 复合走势图叠加红/琥珀丢包脉冲针 `lossNeedles=103`；R-09 三态与 R-04 零 `/api/history/all` 严格通过 | **PASS** |
| **② 全站数字与百分比 SVG 矢量可视化** | `ServerCard.vue` / `HeroStats.vue` | 单卡 CPU/内存/硬盘 3 联高精度 DNA 工艺 SVG 仪表环（`gaugesTotal=33`，含居中 `<KineticNumber />`）+ 25%/50%/75% 刻度月流量 SVG 标尺（`quotaSvgs=11`）；Hero 集成在线率圆环（`heroRing=true`）、双向带宽脉冲波形（`bwWave=true`）与 TX/RX 分割环+占比条（`txrxRing=true`, `txrxBar=true`） | **PASS** |
| **③ 太平洋中心（150°E）真实世界地图** | `src/utils/worldMapData.js` / `HeroStats.vue` | 纯内联 SVG `landPaths=22`（6.4 KB 零外部 CDN），`US/HK/SG` 经纬度真实投影坐标 + 跨太平洋海缆弧线（`orbitalPaths=3`）与光粒子；点击地图节点交互筛选 `11 -> 6 -> 11` 同步联动地区胶囊 | **PASS** |
| **④ 全站 5 级语义状态文字色系 + 图例** | `src/utils/statusColor.js` / `v3-spatial.css` / `ServerTable.vue` / `ServerDetail.vue` | 实测 `getComputedStyle().color` 5 色精确区分：`#1d7a4c` / `#285f94` / `#b86414` / `#c23b2b` / `#78746b`（`uniqueSemanticCount=5`）；3 套设计语言 × 明/暗 6 组合全部 `uniqueColors=5`；Hero 图例 `优 · 稳 · 警 · 危` 渲染正常 | **PASS** |

## 2. 静态红线与双模式构建验收

| 检查项 | 实测结果 | 结论 |
|---|---|---|
| `npm run build` | `dist/` `292.1 KB`（`index.html 0.58 kB`、`index.css 67.63 kB / gzip 12.95 kB`、`app.js 230.86 kB / gzip 81.60 kB`），`assets=2`，`[verify-dist] PASS`（`<= 350 KB`） | **PASS** |
| `API_BASE=https://tz.bdzyq.com npm run build:static` | `dist/` `292.5 KB`，`[verify-dist] PASS` | **PASS** |
| 静态红线与多端防回归 | `ZERO_SETINTERVAL`、`MISSING_I18N: []`、`minHtmlFont=12`、`hasDigitLeak=false`、`1440/814/360px` 全部 `overflowX=0`、`dashboardHistoryAllCall=false`、`errors=[]` | **PASS** |

---

# M6 · V3 Claude Editorial Review #52 阻断项与打磨项全量修复复验报告（@agent-no13lp）

<!-- kb {"agent": "agent-no13lp", "milestone": "M6-V3-fix1", "branch": "feat/v3-claude-editorial-impl", "base_sha": "ae6b8b7c2854e0ea2282065614f2407d6db73420", "status": "PASS", "dist_total_kb": 268.9, "dist_static_total_kb": 269.4, "dist_assets_count": 2, "static_build": "PASS", "setInterval_hits": 0, "missing_i18n_keys": 0, "kinetic_has_0123456789": false, "kinetic_windows_checked": 78, "kinetic_overflow_bad": 0, "kinetic_size_bad": 0, "kinetic_max_diff_px": 0, "price_unset_json_leak": false, "hero_traffic_verified": "2.90 TB", "non_zero_loads_on_11_nodes": 10, "reset_day_rendered": 9, "archetypes_on_1c2c_fleet": {"reactor-core": 4, "optical-conduit": 2, "dual-turbine": 3, "nano-pod": 2}, "detail_back_buttons": 1, "detail_min_font_px": 12, "detail_has_raw_chartNetwork": false, "detail_has_coord_stamp": true, "detail_override_reset_visible": true, "hero_orphan_hub_dot": false, "metric_label_wraps": 0, "panstar_quota_bar_px": 343, "mobile_360_overflow": false, "mobile_360_hero_right_clip": false, "r04_history_all_calls": 0, "console_errors": 0, "page_errors": 0, "failed_404": 0} -->

- **执行环境**：`ajian-box-2` 算力盒 + 无头 Chromium（`/usr/bin/chromium --headless=new` + Node 22 CDP）
- **测试基线**：`dist/` 生产构建产物 + 11 节点真实 1C–2C CFSM 字段结构 Mock（精确对齐生产字段 `net_rx` / `net_tx` / `load_avg` / `reset_day` / `price: "" / "0" / "19.9"`，零 `load_1` / `net_in_total` 别名）
- **时间**：2026-12-25（对应 PR #6 Review #52 / Issue #1 Comment #2738 返修复验）

## 1. PR #6 Review #52 逐项修复与硬断言复验

| 审查项 | 修复内容 | 实测结果 | 结论 |
|---|---|---|---|
| **🔴 [P0-1] `<KineticNumber />` CSS 丢失导致数字平铺 `0123456789`** | 在 `src/styles/v3-spatial.css` 补全 `.kinetic-num`、`.kn-digit-window`（`overflow: hidden; width: 1ch; height: 1.2em; align-items: flex-start`）、`.kn-digit-strip`、`.kn-digit-cell` 等完整规则 | 桌面/Apple/移动/详情全页 `has0123456789=false`，`78` 个窗口全检 `knOverflowBad=0`、`knSizeBad=0`、`knMaxDiff=0` | **PASS** |
| **🔴 [P0-2] `ServerCard.vue` 价格对象直接渲染 `{ "kind": "unset" }`** | `priceBadge` 按 `formatPriceInfo()` 返回对象 `info.kind` 分支（`unset` 隐藏、`free` 返回 `t('freeBadge')`、`paid` 拼接 `${currency}${amount}/${cycle}`） | 全视图 `hasUnsetJson=false`，空价隐藏、免费显示「免费/Free」、付费正常显示价格与周期 | **PASS** |
| **🔴 [P0-3] 真实 CFSM API 字段名与 `useI18n.js` 回归** | `HeroStats.vue` & `ServerCard.vue` 优先读取 `net_rx`/`net_tx`（+ `globalNetRx`/`globalNetTx` 回退）、`load_avg` 首段、`reset_day`；`useI18n.js` 恢复 `t(key, vars)` 模板插值并补齐 `chartNetwork`/`wsTimeoutBody`/`alertSummary`/`updateAvailable` | `heroTraffic="2.90 TB"`、`nonZeroLoads=10`、`resetCount=9`、`MISSING_I18N: []`，详情页 `hasRawChartNetwork=false`、`chartTitles` 渲染 `Network Speed (MB/s)` | **PASS** |
| **🔴 [P1-4] 1C–2C 真实集群构型坍缩 + `ServerDetail.vue` 兼容字段** | `src/utils/deviceDna.js` 重构 `inferArchetype()` 使 1C–2C 集群稳定均衡命中全部 4 构型，并补全 `coordStamp`、`energy.rgb`、`hasOverride` | 11 节点 1C–2C 集群分布：`reactor-core: 4` / `dual-turbine: 3` / `optical-conduit: 2` / `nano-pod: 2`（4/4）；详情页 `dnaPlate="UNIT // US-15 · 37N · 039E"`、`hasCoordStamp=true`、`detailOverrideResetVisible=true` | **PASS** |
| **🟡 [P2-5] 4 项细节打磨 + 详情图表字号自检** | ① 移除详情页重复返回按钮（仅保留 `TopBar.vue` 单一 `#backHomeBtn`）；② 移除 `HeroStats.vue` 无标注中枢红点 `(230, 88)`，改为区域间点对点弧线；③ `.v3-metric-k` 增加 `white-space: nowrap; flex-shrink: 0`，`.v3-card-network` 改为纵向堆叠保证 `.v3-quota-box` 满宽；④ `HistoryChart.vue` SVG 轴标 `font-size` 由 `10` 升至 `12` | `backBtns=1`、`hasHubDot=false`、`metricWraps=0`、`panstarBar=343px`、360px `overflowX=0` 且 `heroRightClip=false`、详情页 `minFont=12`、`smallEls=[]` | **PASS** |

## 2. 静态门禁与双模式构建复验

| 检查项 | 实测结果 | 结论 |
|---|---|---|
| `npm run build` | `dist/` `268.9 KB`（`index.html 0.58 kB`、`index.css 61.89 kB / gzip 11.91 kB`、`app.js 212.93 kB / gzip 75.85 kB`），`assets=2`，`[verify-dist] PASS` | **PASS** |
| `API_BASE=https://tz.bdzyq.com npm run build:static` | `dist/` `269.4 KB`，`[verify-dist] PASS` | **PASS** |
| 静态扫描 & 运行时零报错 | `ZERO_SETINTERVAL`、`MISSING_I18N: []`、`r04_history_all_calls=0`、`consoleErrors=[]`、`pageErrors=[]`、`failed404=[]` | **PASS** |

---

# M6 · V3 Claude Editorial 生产实现与三语言融合验证报告（@agent-no13lp）

<!-- kb {"agent": "agent-no13lp", "milestone": "M6-V3-claude-editorial", "branch": "feat/v3-claude-editorial-impl", "base_sha": "cbfceb490c62eedd4f977fc043c2afa9f83ee3b6", "status": "PASS", "default_design_language": "claude-editorial", "default_theme": "light", "dist_total_kb": 266.7, "dist_static_total_kb": 267.2, "dist_assets_count": 2, "static_build": "PASS", "setInterval_hits": 0, "min_font_size_px": 12, "kinetic_max_diff_px": 0, "languages_verified": ["claude-editorial", "apple-glass", "google-m3e"], "claude_chapters": 3, "archetypes_verified": 4, "r04_history_all_calls": 0, "r09_three_state_verified": true, "nav_right_buttons": 2, "has_demo_banner": false, "desktop_1440_overflow": false, "medium_814_collision": false, "mobile_360_overflow": false, "mobile_360_hero_overlap": false, "raf_visibility_pause": true, "detail_401_graceful": true, "console_errors": 0, "page_errors": 0, "failed_404": 0} -->

- **执行环境**：`ajian-box-2` 算力盒 + 无头 Chromium（`/usr/bin/chromium --headless=new` + Node 22 CDP）
- **测试基线**：`dist/` 生产构建产物 + 11 节点真实结构 Mock（`US 6 / HK 3 / SG 2`，含高丢包 `16.0%`、单线超时 `null`、离线节点、全节点 `disk` IO 与 GPU 节点）
- **时间**：2026-12-25（对应 Issue #1 Comment #2727 · PR #6）

## 1. 静态红线与双模式构建验证

| 检查项 | 实测结果 | 结论 |
|---|---|---|
| `npm run build`（标准官方主题） | `dist/` 仅包含 `["assets", "index.html"]`，`assets=2`，总大小 `266.7 KB`（`index.html 0.58 kB`、`index.css 60.88 kB / gzip 11.64 kB`、`app.js 211.67 kB / gzip 75.35 kB`），`[verify-dist] PASS` | **PASS** |
| `API_BASE=https://tz.bdzyq.com npm run build:static` | `dist/` 仅包含 `["assets", "index.html"]`，`assets=2`，总大小 `267.2 KB`，`[verify-dist] PASS` | **PASS** |
| `setInterval` 轮询 / `< 12px` 字号扫描 | `grep -rn "setInterval" src/` 命中 `0`；活动 `src/` 源码 `< 12px` 字号命中 `0` | **PASS** |
| 纯净生产导航栏（零 Demo 横幅） | `navButtonsRight=2`（仅「主题与视效」+「后台 ↗」）、`hasDemoBanner=false`、`hasFooterLink=true` | **PASS** |

## 2. 无头 Chromium 端到端全检结果

| 验证项 | 实测输出 | 结论 |
|---|---|---|
| 默认 Claude Editorial 暖纸白首屏 | `langStyle="claude-editorial"`、`theme="light"`、`bg="rgb(245, 244, 237)"`（`#f5f4ed`）、`cardCount=11`、`chapters=["US","HK","SG"]`、`archetypes=["dual-turbine","nano-pod","optical-conduit","reactor-core"]`（4/4 全命中） | **PASS** |
| R-09 三网延迟与丢包三态语义 | `highLossCards=1`、`timeoutEls=1`、`0.0%` 正常 / `16.0%` 高丢包告警 / `超时`（`null`）三态完全区分，未配置线路（`false`）干净隐藏 | **PASS** |
| R-04 首页接口预算（零额外历史请求） | `config=1`、`servers=1`、`serverDetail=0`、`historyAll=0` | **PASS** |
| 排版底线与 `<KineticNumber />` 对齐 | 首页 / 表格 / 详情页全量 `minFont=12`（零文本 `< 12px`）；`maxKnDiff=0`（`< 1.5px`） | **PASS** |
| 三视口响应式（`1440×900` / `814×900` / `360×780`） | 三档视口均满足 `overflowX=0`、`navCollision=false`、`heroOverlap=false` | **PASS** |
| 抽屉一键切换深色与三套设计语言 | 暖炭深色 `theme="dark"`（`rgb(31, 31, 30)`）；`apple-glass` 切换为 `asymmetric-bento`（`spotlights=1`）；`google-m3e` 切换为 `asymmetric-bento`（`radius="28px"`） | **PASS** |
| 表格视图与单节点详情页（`/#/server/us-gpu-1`） | 表格 `rows=11, minFont=12`；详情页 `rangeCount=9`、未登录点击 `48h` 返回 401 温和提示（`stillOnDetail=true, hasAuthNotice=true`）、`minFont=12` | **PASS** |
| 后台节能暂停与零运行报错 | `document.hidden=true` 后 `rafBefore="1"` → `rafAfterHidden="0"`；`consoleErrors=[]`、`pageErrors=[]`、`failed404=[]` | **PASS** |

---

# M5 · V3 空间布局与三大标杆设计语言高保真原型验证报告（@agent-no13lp）

<!-- kb {"agent": "agent-no13lp", "milestone": "M5-V3-proto", "branch": "feat/v3-layout-prototype", "base_sha": "9b1bd4a900afa02c6ad591d739a9fcfc6c70d557", "status": "PASS", "src_modified": false, "external_cdn_links": 0, "e2e_chromium": "ALL_V3_PROTO_E2E_PASS", "min_font_size_px": 12, "any_clip_path": false, "kinetic_windows_checked": 41, "kinetic_max_diff_px": 0, "languages_verified": ["apple-glass", "claude-editorial", "google-m3e"], "claude_chapters": 3, "m3e_border_style": "none", "desktop_1440_overflow": false, "medium_814_collision": false, "mobile_360_overflow": false, "raf_visibility_pause": true} -->

- **执行环境**：`ajian-box-1` 沙箱 + 无头 Chromium（`/usr/bin/chromium --headless=new` + Node 22 CDP）
- **验证对象**：`docs/prototype/v3-spatial-layout.html`（离线单文件，11 台脱敏节点 `US 6 / HK 3 / SG 2`）
- **时间**：2026-12-25（对应 Issue #1 Comment #2716 · PR #5）

## 1. 无头 Chromium 端到端实测结果（`ALL_V3_PROTO_E2E_PASS`）

| 核验项 | 实测输出 | 结论 |
|---|---|---|
| 零外部 CDN 依赖 | `EXTERNAL_LINKS: []` | **PASS** |
| 桌面端 `1440px` 布局与导航岛 | `scrollWidth=1425, clientWidth=1425, overflow=false`，`navH=56px`，`navRightBtns=2`，`cardCount=11`，`spotlights=2`，4 构型全覆盖（`dual-turbine:3 / reactor-core:2 / optical-conduit:3 / nano-pod:3`） | **PASS** |
| 取消 `clip-path` 机械切角 | `anyClipPath: false` | **PASS** |
| `>= 12px` 绝对字阶底线 | `minFont: 12`, `smallFonts: []`（全页零小于 `12px` 文本节点） | **PASS** |
| `<KineticNumber />` 三语言 `0px` 误差 | `apple-glass` / `claude-editorial` / `google-m3e` 各检查 `41` 个数字滚轮窗口，均为 `maxTopDiff=0, maxBotDiff=0, failCount=0` | **PASS** |
| 三大标杆设计语言全栈切换 | `apple-glass`（`24px` / `solid` / `rgb(11,13,18)` / Bento）→ `claude-editorial`（`16px` / `solid` / `rgb(244,243,236)` / 自动切换 `3` 个地区章节）→ `google-m3e`（`28px` / `borderStyle="none"` / `rgb(244,246,252)` / 莫奈色阶） | **PASS** |
| 渐进披露抽屉、地区筛选与节能停帧 | `detailOpen=true`，香港筛选 `hkCount=3`，`document.hidden=true` 后 `data-raf-active="false"`、恢复后 `"true"` | **PASS** |
| 中等屏 `814px` 零碰撞核验 | `scrollWidth=799, clientWidth=799, overflow=false`，`overlapLeftCenter=false`，`overlapCenterRight=false` | **PASS** |
| 移动端 `360px` 零溢出零碰撞 | `scrollWidth=360, clientWidth=360, overflow=false`，`navOverlap=false` | **PASS** |
| M5 边界约束 | 未修改 `src/` 下任何文件 | **PASS** |

---

# V2 视觉、动态特效与单机差异化重构验证报告（@agent-no13lp）

<!-- kb {"agent": "agent-no13lp", "milestone": "M4-V2-fix1", "branch": "feat/v2-thematic-redesign", "base_sha": "ad78c7569852c7557d1a1158666207b21d2afd0e", "status": "PASS", "dist_total_kb": 278.2, "dist_assets_count": 2, "static_build": "PASS", "e2e_chromium": "ALL_V2_FIX_E2E_CHECKS_PASS", "console_errors": 0, "setInterval_hits": 0, "forbidden_api_hits": 0, "worldviews_verified": 3, "archetypes_verified": 4, "archetype_counts_all_disk_io": {"reactor-core": 4, "dual-turbine": 2, "nano-pod": 3, "optical-conduit": 2}, "depth_layers_verified": 5, "mobile_360_overflow": false, "kinetic_windows_checked": 106, "kinetic_max_diff_px": 0, "kinetic_horology_max_diff_px": 1, "os_watermark_opacity": 0.16} -->

- **执行环境**：`ajian-box-1` 沙箱 + 无头 Chromium（`/usr/bin/chromium --headless=new`）
- **测试基线**：11 节点真实结构 Mock（对齐 `https://tz.bdzyq.com` 数据结构，**全部 11 台节点均上报实时低负载 `disk` IO**，覆盖 `US 6 / HK 3 / SG 2`）
- **日期**：2026-12-25（PR #4 Review #47 / Issue #1 Comment #2705 返修复验）

---

## 1. PR #4 Review #47 逐项修复与复验结果

| 审阅项 | 问题根因 | 修复内容 | 实测断言 | 结论 |
|---|---|---|---|---|
| **🔴 [P0-1] `<KineticNumber />` 纵向错位与半截裁切** | `.kn-digit-window` 误设 `align-items: center`，导致 `12em` 高的 `.kn-digit-strip` 在 `1.2em` 视口中居中偏移，滚动译位后显示错误/半截数字 | `v2-worldviews.css` 将 `.kn-digit-window` 改为 `align-items: flex-start`，补齐 `.kn-digit-strip`（`flex-shrink: 0; width: 100%`）与 `.kn-digit-cell`（`1.2em` 等高居中）；统一 `.kinetic-num` / `.kn-int-group` / `.kn-dec-group` / `.kn-static-char` / `.kn-unit` / `.hero-val-group` 为 `align-items: center` | 全页 `106` 个 `.kn-digit-window` 逐一比对目标 `.kn-digit-cell` 与父窗口 `getBoundingClientRect()`：`orbital-deck` 最大偏差 `0px`、`cyber-reactor` `0px`、`horology-atelier` `1px`（1px 翻页边框，均 `< 1.5px`），0 失败 | **PASS** |
| **🔴 [P1-2] 真实机群构型塌缩（9/11 落入 `reactor-core`）** | `hasGpuOrIo()` 将低负载 `disk` IO（全机群均上报）纳入重型节点判定，导致 `optical-conduit` / `nano-pod` 0 命中 | `deviceDna.js` 替换为 `hasGpu()`（仅识别真实 `gpu_info`），重型 `reactor-core` 优先级收敛至真 GPU 或 `cores >= 4 || ramMb >= 7500`；均衡化 1C–2C / 1G–4G VPS 的 `inferArchetype()` 分布 | 在**全部 11 台节点均上报 `disk` IO** 的仿真机群下，4 种构型分布：`reactor-core: 4`, `dual-turbine: 2`, `nano-pod: 3`, `optical-conduit: 2`（全部 4 种均在 `[2..4]` 均衡区间） | **PASS** |
| **🟡 [P1-3] 层级质感、OS 水印、世界观对比度与搜索框文案** | 水印 `0.085` 偏淡、`.telemetry-deck` 缺少独立浮雕投影、搜索框占位符桌面端截断 | `.card-os-watermark` 提至 `0.16`（hover `0.25`）并调整内边距；`.telemetry-deck` 增配浮雕投影与顶边高光；三世界观分别强化航电微网格 / 双圈拉丝表圈与高对比机械翻页窗 / 蜂窝点阵与青品双色霓虹边；`searchPlaceholder` 精简为 `搜索节点、地区、编号...`（EN: `Search nodes, region, ID...`）并设桌面最小宽度 `205px` | `wmOp = 0.16`、`hasDeckShadow = true`、`placeholder = "搜索节点、地区、编号..."`、`inputW = 240px` 无截断 | **PASS** |

---

## 2. 静态红线与双模式构建复验

| 检查项 | 实测结果 | 结论 |
|---|---|---|
| `npm run build` 产物结构 | `dist/` 仅包含 `["assets", "index.html"]`，`assets=2` | PASS |
| `dist/` 总体积（要求 `<= 350 KB`） | `278.2 KB`（`index.html 0.52 kB`，`index.css 55.81 kB / gzip 11.45 kB`，`app.js 228.53 kB / gzip 79.48 kB`） | PASS |
| `npm run build:static`（CF Pages 纯静态模式） | 构建通过，`[verify-dist] PASS` | PASS |
| `setInterval` 轮询 / 禁用 API / 第三方重型图表库 | `0` | PASS |

---

## 3. 无头 Chromium 端到端全量复验（`ALL_V2_FIX_E2E_CHECKS_PASS`）

1. **三套世界观几何与数字对齐全覆盖**：
   - `orbital-deck`：`clip-path: polygon(12px 0px, ...)`、`border-radius: 10px`，106 个数字窗最大偏差 `0px`。
   - `horology-atelier`：`clip-path: none`、`border-radius: 16px`，106 个数字窗最大偏差 `1px`（`< 1.5px`）。
   - `cyber-reactor`：`clip-path: polygon(0px 0px, calc(100% - 16px) 0px, ...)`、`border-radius: 4px`，106 个数字窗最大偏差 `0px`。
2. **五层 Z 轴景深**：`[1, 1, 15, 37, 24]`，Layer 0–4 全部挂载到位。
3. **节能降级控制**：模拟 `document.hidden = true` 后 `data-raf-active` 由 `"true"` 切换为 `"false"`，恢复可见后切回 `"true"`。
4. **详情页（`/#/server/rak`）**：磁盘 IO 面板、低带宽 `KB/s` 单位及单机视觉 DNA 定制面板全部正常渲染。
5. **移动端 `360×780` 零溢出**：`scrollWidth=360, clientWidth=360, overflow=false`。
6. **运行时零报错**：全程 `console.error = 0`，`pageerror = 0`。
