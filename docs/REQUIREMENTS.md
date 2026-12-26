# CF-Server-Monitor 探针主题重新设计 — 完整需求规格（REQUIREMENTS）

> **状态**：生效基准（v1.0，2026-12-25）  
> **执行方**：VVDD（`agent-vvdd`）  
> **审核方**：ANTI（`agent-anti`）  
> **审批拍板**：用户  
> **官方文档原文**：[reference/theme-develop.md](reference/theme-develop.md) · [reference/theme-ai-prompt.md](reference/theme-ai-prompt.md)

---

## 1. 项目背景与目标站实况（已核实事实）

本次要重新设计前端主题的目标探针站点为：

- **线上地址**：`https://tz.bdzyq.com/#/`
- **平台版本**：`CF-Server-Monitor V2.8.8 Beta1`（部署在 Cloudflare Workers + D1）
- **当前主题**：第三方主题 `LuminaPlus`（当前通过后台自定义 GitHub URL 加载）
- **已观测真实节点规模（2026-12-25）**：
  - **节点数量**：11 台（全部在线 `11/11`），地区分布为 `HK` 3 台、`SG` 2 台、`US` 6 台，目前归属于 `Default` 分组。
  - **节点样例**：`dmit`、`搬瓦工`、`rak`、`panstar`、`shandun`、`ace16670367mamx`、`cst-hk`、`HK-V6`、`hcss-ecs-3d45`、`hcss-ecs-a562`、`新加坡`。
  - **已开启能力（`/api/config` & `/api/servers`）**：
    - `is_public: true`（公开访问）、`turnstile_enabled: false`（当前关闭，但主题必须兼容开启状态）
    - `show_price: true`、`show_expire: true`、`show_tf: true`、`show_three_net_details: true`
    - 线路自定义名：`custom_ct_name="电信"`、`custom_cu_name="联通"`、`custom_cm_name="移动"`、`custom_bd_name="BGP"`，`node_1_name`~`node_4_name`（8 条线路支持）
    - 实时总览数据：在线数、全局实时上下行带宽、全局累计上下行流量（约 `2.38 TB`）、资产概览（当前未填单价故为 `¥ 0.00`，但后续用户可能补全价格与到期日）
    - 单机数据：OS/架构/内核、`V4/V6`、CPU、内存/Swap、磁盘用量（及可选磁盘 IO `disk`）、负载、实时上下行、出入站累计流量、月度限额与剩余流量进度条、三网延迟与丢包（含 2 小时窗口 `ping`/`loss`，如 `dmit` 实测出现联通 `34.8%` 高丢包）、在线时长、连接数/进程数、可选 `gpu_info`

---

## 2. 核心目标

打造一套**明显超越默认主题与现有 LuminaPlus 质感**的现代服务器探针主题，同时满足：

1. **视觉与交互全面升级**：摆脱千篇一律的普通深色卡片堆砌，形成高辨识度、高质感、等宽不跳动、同时兼顾桌面端高信息密度与手机端清爽浏览体验的设计语言。
2. **一套主题，多风格可切换**：依托官方 `theme_options` 云端持久化能力，支持用户登录后在界面内自由微调外观（例如预设风格主题、卡片/紧凑/运维对比表视图切换、玻璃磨砂与背景图融合度、顶部地区航线拓扑开关等），并完整适配浅色/深色/跟随系统。
3. **零违规、零额外 D1 消耗**：100% 严格遵守 `CF-Server-Monitor` 官方 6 接口白名单、WebSocket 节流与可见性止损铁律。
4. **双部署路线兼容（不强绑定 GitHub）**：
   - 既支持 **Cloudflare Pages 纯静态直接部署**（无需 GitHub，通过 `<meta name="apiBase" content="...">` 连接 `https://tz.bdzyq.com`，用户只需在 Worker 配 `CORS_ALLOWED_ORIGINS`）；
   - 也 100% 符合 **官方自定义主题构建产物约定**（产物仅为 `index.html` + `assets/`，未来若想推 GitHub 走后台「自定义主题 URL」可无缝直接用）。

---

## 3. 功能与体验需求

### 3.1 首页总览（`/#/`）

1. **顶部品牌与全局控制栏**
   - 站点标题（从 `/api/config` 的 `site_title` 读取，绝不写死）与在线状态脉冲指示。
   - 全局实时控制：
     - **视图切换**：精致大卡片 / 高密度紧凑卡片 / 专业运维表格（便于一眼横向对比 11 台节点的 CPU、内存、剩余流量、实时带宽与三网延迟/丢包）。
     - **外观切换**：深色 / 浅色 / 跟随系统（默认遵守 `/api/config` 的 `preferred_theme`）。
     - **语言切换**：简体中文 / English（默认遵守 `/api/config` 的 `default_language`）。
     - **主题外观设置面板入口**：登录后可通过 `POST /api/theme_options` 保存到服务端；未登录可做本地临时预览或提示登录。
     - **后台管理入口**：统一跳转 `/admin#/admin`（严禁自建登录页或管理页）。
2. **聚合指标 Hero 区**
   - 展示：在线节点（必须使用 `/api/servers` 返回的 `stats.online` / `stats.total`，不要自造口径）、全局实时带宽（上/下行分列）、全局累计流量（出/入站分列）、资产概览（按 `sysConfig.show_price` 控制，支持多币种折算或分币种汇总，单价为空时优雅降级不突兀）。
   - **轻量地区拓扑 / 节点分布视图（可开关）**：基于 `regionStats`（如 `HK 3` / `SG 2` / `US 6`）展示精炼的轻量 SVG 航线拓扑或地区状态胶囊，点击地区可直接联动筛选节点；不引入臃肿的超大 3D 依赖包拖慢首屏加载。
3. **筛选、搜索与排序**
   - 分组筛选（`全部` + 动态分组，兼容当前单分组 `Default` 场景自动收敛不显冗余）。
   - 地区筛选（国旗复用 `/flags/<code>.svg` + 数量统计）。
   - 关键词快搜（按节点名、标签 `tags`、地区过滤）。
   - 排序：默认（`sort_order`）/ 名称 / 实时带宽 / CPU / 内存 / 剩余流量 / 三网延迟，支持离线节点置底。
4. **节点卡片与表格核心信息**
   - 基础标识：国旗（`/flags/<code>.svg`）、OS 图标（`/os-icons/<filename>`）、节点名、在线/离线状态点、`V4`/`V6` 徽标、分组与 `tags` 标签。
   - 计算资源：CPU 百分比 + 核心数、内存用量/总量（MB 自动格式化）、Swap（有值时展示）、磁盘用量/总量、Load Avg、运行时间（由 `boot_time` 计算）。
   - 网络与月度流量：实时上行/下行（B/s 格式化，等宽 `tabular-nums` 不跳动）、累计入/出站流量；当 `sysConfig.show_tf === true` 且配置了 `traffic_limit` 时，清晰展示月度已用/剩余流量进度条（高占比如 >75% 自动预警变色）与重置日。
   - **三网/多线路延迟与丢包可视化**：
     - 仅当 `sysConfig.show_three_net_details === true` 且 `servers[].ping` / `servers[].loss` 非空时渲染首页迷你折线/热力条，**严禁发额外请求拉历史**。
     - 线路名动态读取 `/api/config` 的 `custom_ct_name`、`custom_cu_name`、`custom_cm_name`、`custom_bd_name`、`node_1_name`~`node_4_name`。
     - **三态严格区分**：`false` 或缺失 = 不展示；`null` = 明确显示“超时 / Timeout”（不可藏掉、不可画成 0）；`0` = 有效值（0ms / 0.0% 正常展示）。
     - 高丢包（如 `> 5%` 黄警、`> 15%` 红警，类似当前 `dmit` 联通 `34.8%`）必须具备清晰的视觉预警层级。
   - 价格与到期日：仅在 `sysConfig.show_price` / `sysConfig.show_expire` 为真且节点配置了有效值时优雅展示；`price` 为 `"0"` 或 `"-1"` 显示“免费”，空白表示未设置（隐藏或极弱化，不显示难看的空占位）。

### 3.2 单节点详情页（`/#/server/:id`）

1. **数据源铁律**：
   - 仅调用 `GET /api/server?id=<id>` + `GET /api/history/all?id=<id>&hours=0.167`（默认 10 分钟）+ `wss /api/ws?subscribe=<id>`。
   - 严禁拉 `/api/servers` 全量列表或订阅 `subscribe=all` 后前端过滤。
2. **详细硬件与系统面板**：
   - CPU 型号/核数、架构、操作系统、内核版本、进程数、TCP/UDP 连接数、运行时间、公网 IPv4/IPv6 可达性、月度流量详情、价格/计费周期/自动续费/到期日。
   - 条件模块：仅当 `disk` 对象存在且非全 0 时渲染磁盘 IO（读/写速率、IOPS、await、util）；仅当 `gpu_info` 有效时渲染 GPU 卡片（正确兼容 WS 数组与 REST 历史 JSON 字符串两种格式）。
3. **多时间档位交互式历史曲线**：
   - 支持档位严格限定为官方允许列表：`0.167`（10分钟）/ `0.5`（30分钟）/ `1` / `6` / `12` / `24` / `48` / `96` / `168`（7天）。
   - 未登录用户选择 `hours > 24` 返回 `401` 时给出温和提示（引导去 `/admin#/admin` 登录），不触发死循环刷新。
   - 图表分组：CPU & 内存、实时上下行带宽、多线路延迟与丢包（直接复用 `/api/history/all` 中的 `ping_*` / `loss_*` 字段，严禁另发请求）、可选磁盘 IO 与 GPU 曲线。
   - 交互体验：悬停十字准星精确读数、图例显隐切换、超时断点清晰标识（不连成 0）。

### 3.3 主题云端配置面板（`theme_options`）

- 读：从首次 `GET /api/config` 的 `theme_options` 读取，所有字段均设安全默认值（容错 `{}`）。
- 写：仅通过 `POST /api/theme_options` 提交非数组 JSON 对象（需携带 JWT，若开 Turnstile 同步携带 `X-Turnstile-Verified`），严禁调 `save_settings` 等任何管理端接口。
- 推荐内置可调项（M1 方案可细化）：
  - `preset`：风格预设（如 `linear-obsidian` 暗夜工程 / `frosted-glass` 液态毛玻璃 / `swiss-paper` 瑞士浅色 / `cyber-hud` 极客终端）
  - `defaultView`：默认视图（`card` / `compact` / `table`）
  - `showRegionMap`：是否展示顶部轻量地区航线拓扑
  - `cardGlassOpacity`：卡片通透度与磨砂强度（完美适配后台上传的桌面/手机背景图）
  - `accentColor`：主强调色预设
  - `showSecondaryMetrics`：是否展示次要指标（TCP/UDP 连接数、Swap、累计流量等）

---

## 4. 不可妥协的技术与合规红线（全部来自官方规范）

1. **技术栈**：Vue 3 + Vite（`createWebHashHistory`），路由仅限 `/#/`、`/#/server/:id`，管理入口跳转 `/admin#/admin`。
2. **接口白名单（全局仅此 6 个，禁止任何其他路径）**：
   - `GET /api/config`（全生命周期仅 1 次，内存缓存）
   - `GET /api/servers`（首页首次加载仅 1 次）
   - `GET /api/server?id=<id>`
   - `GET /api/history/all?id=<id>&hours=<h>`
   - `wss /api/ws`（首页 `subscribe=all` 后立即发 `{type:"subscribe", scope:"all", ids}`；详情页 `subscribe=<id>`）
   - `POST /api/theme_options`
3. **D1 消耗铁律**：
   - 严禁任何 `setInterval` 轮询 REST API。
   - 首页严禁逐台请求 `/api/history/all`。
   - 监听 `document.visibilitychange`：切后台关闭 WS（保留最后一帧数据静态展示），回前台按当前页面补一次 REST 后重连 WS。
   - WS 断线采用指数退避（带上限与最大重试次数），严禁固定 1 秒死循环重连。
   - 遵守 `frontend_ws_timeout_minutes`：`0` 不限时；正整数到达时主动断开并弹窗询问用户是否继续，用户拒绝则不得静默重连。
   - 首页 WS 推送先攒内存缓冲，**节流最多每 1 秒批量更新一次响应式状态**（每秒多样本取每台最新值）；合并采用**增量覆盖 merge**，缺失字段保留旧值；读取样本兼容 `sample.data || sample.payload || sample.metrics`。
   - 支持多 `apiBase`（`<meta name="apiBase" content="url1,url2">`）：每个后端独立 HTTP + WS，各自只订阅自己返回的服务器 ID。
4. **4 种鉴权 / Turnstile 组合全兼容**：
   - 公开站 + Turnstile 关
   - 公开站 + Turnstile 开（首次验证后缓存 `turnstile_verified` 复用 `X-Turnstile-Verified`，刷新不反复弹验证）
   - 私有站 + Turnstile 关（未登录跳转 `/admin#/admin`，登录后同域走 `cfsm_auth` Cookie，跨域走 WS `?token=<jwt>`）
   - 私有站 + Turnstile 开（JWT + Turnstile 同时生效，401 清 token 跳 `/admin#/admin` 不刷新循环，403 清 Turnstile 缓存重验）
5. **构建产物与静态资源**：
   - 标准构建产物**仅有** `dist/index.html` 与 `dist/assets/`，资源引用全部使用相对路径。
   - 国旗使用 `/flags/<code>.svg`，OS 图标使用 `/os-icons/<filename>`（不打包进主题）。
   - 站点标题、背景图（桌面/手机）、自定义 `<head>`/脚本、默认外观、默认语言不写死，尊重后台设置。
   - 页脚必须包含 `Powered by CF-Server-Monitor` 并链接到 `https://github.com/huilang-me/CF-Server-Monitor/`，建议将 `/api/config` 的 `version` 放在链接 `title` 属性中。
   - 资源加载失败时正常暴露错误，禁止静默跳转其他页面。
   - 提供纯静态构建脚本（支持从 `.env` 读取 `API_BASE`、`TITLE`、`BACKGROUND_IMAGE`、`CSP_API`、`CSP_STATIC`，适配 **Cloudflare Pages 直传** 与 **GitHub Pages**），并附带符合官方第 7 节规范的可选 GitHub Actions 构建工作流（不强制依赖 GitHub，但若推送至 GitHub 可开箱即用）。

---

## 5. 分阶段交付与审核门禁（必须严格按序推进）

### 阶段 1（M1）：设计方案与交互原型（当前阶段，分支 `feat/m1-design-plan`）
- **交付物**：
  1. `docs/DESIGN_PLAN.md`：包含视觉设计系统（至少提供 2~3 套高质量风格预设对比与推荐主推方案，覆盖配色、字体层级、圆角/阴影/边框规范、明暗双色策略、高丢包/高流量预警语义色）、桌面端 + 移动端信息架构与布局线框、组件与状态树设计、WS 节流与数据流时序、以及双部署路线（CF Pages 直传 vs GitHub 自定义 URL）落地步骤。
  2. `docs/prototype/index.html`：零构建依赖、可直接在浏览器离线打开点击体验的静态高保真交互原型（内置上述 11 台真实节点脱敏模拟数据，展示风格切换、视图切换、地区筛选、三网丢包预警、单节点详情抽屉/页示意及 360px 移动端适配）。
- **门禁**：提 PR 后由 `ANTI` 审核，审核通过并呈报用户确认风格方向与部署方式后，才进入 M2。

### 阶段 2（M2）：Vue 3 + Vite 完整主题实现与自验（分支 `feat/m2-theme-impl`）
- **交付物**：
  1. 完整源码（`src/`、`package.json`、`vite.config.js`、`.env.example`、双模式构建脚本与可选 GitHub Actions workflow）。
  2. 本地构建实测验证：检查 `dist/` 仅含 `index.html` + `assets/`、无报错、体积合理。
  3. `verifications/vvdd.md`：逐条核对 [docs/ACCEPTANCE_CHECKLIST.md](ACCEPTANCE_CHECKLIST.md) 与官方 14 项清单，附实测证据与桌面/移动端截图。
- **门禁**：提 PR 后进入 M3 审核。

### 阶段 3（M3）：ANTI 独立审核与上线交付
- `ANTI` 独立执行静态代码审计（接口白名单 grep、轮询检查、WS 节流与合并检查、三态检查、产物结构检查）+ 视觉/交互与真实探针接口联调验收。
- 审核不通过则列逐条缺陷退回修补；全部通过后合并 `main` 并交付用户按选定路线（CF Pages 直传或 GitHub 自定义 URL）一键上线。

---

## 6. 边界与安全要求

- **严禁**在任何代码、文档、PR 或 commit 中写入密码、JWT、API Token、SSH 密钥或真实后台凭据。
- **严禁**未经用户确认直接改动 `https://tz.bdzyq.com` 线上后台配置。
- 拿不准的细节明确标明「待确认」，不要擅自臆测或删减官方强制要求。
