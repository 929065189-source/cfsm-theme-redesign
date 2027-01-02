# Changelog

本项目所有重要变更均记录于此文件。

## [Unreleased] · PULSE V5 机架仪表

界面整体重做，接口、字段语义和计算口径不变。

- **材质**：只用两种。玻璃屏放此刻的实时读数，并且总是嵌在金属里；金属面板放记录和资料。玻璃为中性黑，带紫绿镀膜反光；金属为细喷砂面加抛光倒角。明暗两套配色共用同一规则。指针是一盏灯，附近面板的倒角按距离一起变亮。
- **数字**：所有带数字的文本改用 `Roll.vue`，逐位滚动，数值上升向前转、下降向后转。全局累计流量改为电表样式，保留三到四位小数，原读数在悬停提示中。可复制、可搜索、可朗读的仍是真实文本。
- **曲线**：`Flow.vue` 改为走纸记录，按采样到达的节奏持续左移。历史图的图例显示最新读数，悬停时显示指针处读数。
- **曲线悬浮读数**：鼠标悬浮、点按或用方向键查看带宽和磁盘曲线时，光标旁除了时间，同时显示该时刻的下行和上行（磁盘为读和写）。
- **交互**：在线节点改为每台一盏指示灯，点击进入详情。地区列表、地图和卡片互相联动高亮。卡片展开为详情页，返回时回到原滚动位置。切换明暗时从按钮处扩散。
- **资源图标**：CPU、内存、磁盘改用图标表达，图标本身就是刻度。芯片按占用点亮 16 格，内存条逐颗填充，磁盘沿磁道填充。75% 起变琥珀色，90% 起变红。名称保留在悬停提示和朗读文本中，详情页直接显示。
- **资源告警动效**：CPU、内存、磁盘达到 75% 后，图标已用的部分像烧热的金属一样发光，白热区在里面缓慢流动，玻璃屏底沿同时透出一道光。75% 起为琥珀色，7 秒一轮；90% 起为红色，3.6 秒一轮。没有闪烁、抖动和缩放，图标仍按占用显示刻度。正常区间不动。图标移出屏幕、暂停、开启减少动效或节点离线时静止。
- **修复**：PR #20 之后，所有卡片的 CPU 图标不显示已用格子；暂停和移出屏幕时 CPU、内存的动画没有停；暂停后再滚动到的卡片，图标是空的。
- **卡片**：带宽和资源同在玻璃屏内，线路、流量和日期在面板上。线路改为单行，八条线路时更短。在线时间精确到秒，到期日附剩余天数，3 天内为紫色。离线节点的屏幕变暗，只留指示灯和最后快照。
- **状态外框**：节点外框用颜色和动作表示五种状态，每框只显示最严重的一种。离线为红色，整框常亮并向外扩散；丢包严重为橙色，光点成串跑过且中间有缺；高延迟为黄色，长尾光走走停停；3 天内续期为紫色，按秒一格一格走；正常为绿色，匀速绕行。判定依次为：离线；任一线路丢包高于 5% 或超时；任一线路延迟达到 300 ms；到期日在 3 天内或已过期（需开启到期显示）；其余为正常。节点同时临近续期时，外侧另加一圈紫光。工具栏下方的图例可点击筛选。原「正常」筛选改名「无需关注」，它还会排除资源告警。
- **地图**：海岸线改用 Natural Earth 1:50m 陆地数据（公有领域，不含国界），由 `scripts/build-map.mjs` 生成 `src/pulse/land.js`。按屏幕实际像素绘制点阵、海岸线和三道等深线，陆地明暗跟随真实昼夜。
- **地区**：列表按国家数量排布，五个以内竖排，更多时在主屏底部横排，不出现滚动条。未单独命名的地区显示中文名，不再只显示代码。
- **颜色**：绿、黄、红只用于线路质量和告警。资源和月流量的正常区间改用强调色。
- **修复**：旧入口移除后，私有站和开启 Turnstile 的站点会一直停在骨架屏。四种访问组合现在都按 `/api/config` 处理，未登录跳转 `/admin#/admin`，人机验证通过后缓存复用。
- **修复**：页面四周的白边。打开详情时先沿用卡片已有读数，不再闪骨架屏。
- **性能**：屏幕外的数字和曲线不做动画，曲线限制在约 60 帧，高刷新率屏幕上两帧之间不再唤醒页面，地图航线移到独立画布。开启「减少动效」或暂停时全部静止，系统设置中途改变时立即生效。
- **字体**：数字和西文用 `@fontsource/barlow-semi-condensed`，中文用 Noto Sans SC 的子集，都是 OFL-1.1，随主题打包，合计约 210 KB，不请求外部字体。子集只含界面用字和常见的节点命名用字，其余回退到系统字体。新增中文文案后运行 `scripts/subset-font.py`，漏跑时 `tests/pulse-font.test.js` 会报出缺字。
- V4 的样式和组件移至 `_archive/pulse-v4/`。

## PULSE V4

- 修复刷新后明暗模式被站点默认值覆盖的问题。顶栏和显示设置共用同一份浏览器偏好，支持白天、夜晚和跟随系统的自动模式。
- PULSE 为唯一默认看板，默认地址直接进入；`?pulse&demo#/` 为模拟入口。原主题入口已移除，不再保留两套。
- 线路延迟和丢包率每条线路只显示当前值，历史图可独立切换 6h / 48h，默认 6h。延迟历史用绿色方块表示响应，超时红色，缺测留空。两项数值采用绿、黄、红三色。
- 沿用原矢量地图坐标和往返粒子，新增地图放大、阈值分色、离线提示、按受影响线路数区分的丢包动效和插值速率曲线。
- 首页复用快照与推送。延迟方块和丢包柱图按实际采样范围铺满可用宽度，保留中间断档，并按原始时段展示覆盖格数。详情复用所选时段的历史，无首页逐台查询与历史轮询。

## [v1.7.0-v3] - 2026-12-25

### Milestone M13 · 链路健康判定修正、滚动小时在线时长、丢包纯状态显示与紧凑/表格视图全面对齐升级（对应 Issue #1 Comment #2834）

#### 1. 修正「近 2 小时 / 48 小时链路健康」判定逻辑（连通性与丢包优先）
- **`src/components/PingSparkline.vue`**：链路健康格色彩与健康率计算改为仅以**连通性 + 丢包率**为判定依据，不再因跨洋物理高延迟误判为警告或异常：
  - 绿色（`is-good` / `status-good`）：连通且丢包率 `0%`（`pingVal !== null && (lossVal === null || lossVal <= 0)`），100% 计入健康率。
  - 橙色（`is-warn` / `status-warn`）：存在中轻度丢包（`0 < lossVal <= 15`）。
  - 红色（`is-danger` / `status-danger`）：严重丢包或断连超时（`lossVal > 15 || pingVal === null`）。
  - 未采样空槽保持空心虚线框且不计入分母；悬停 Tooltip 继续展示时间区间、平均延迟（`ms`）与最大丢包率（`%`）；上方三网延迟条仍保留 `<100ms / 100-200ms / >200ms` 延迟分级。

#### 2. 全站统一滚动数字小时制在线时长（`<KineticNumber />`）
- **`src/utils/format.js`**：新增 `calcUptimeHours(bootTime, nowTs = Date.now())`，按 `boot_time` 实时计算在线小时浮点值（离线或无效返回 `null`）。
- **`src/components/ServerCard.vue`、`src/components/ServerTable.vue`、`src/views/ServerDetail.vue`**：卡片视图、紧凑视图、表格视图与详情页统一采用 `<KineticNumber :value="uptimeHours" :decimals="1" :unit="lang === 'zh' ? ' 小时' : ' h'" size="inline" />` 展示实时滚动小时数（离线显示 `离线` / `Offline`），并响应式绑定 `serversState.nowTs`；原生 `title` 保留人类可读的 `fmtUptime`（如 `44天 3小时` / `44d 3h`）拆解提示。

#### 3. 三网丢包高丢包/超时纯内部状态呈现
- **`src/components/ServerCard.vue`、`src/components/ServerTable.vue`、`src/styles/v3-spatial.css`**：移除 `.v3-loss-row.is-loss-warn`、`.v3-loss-row.is-loss-mild` 及 `.v3-server-card.is-high-loss` 的外框背景色、边框色与顶部红条覆写，所有丢包行保持 100% 一致的中性卡片底色与细框线，仅内部历史丢包小格、实时丢包百分比文字与状态圆点随丢包状态变色；表格与紧凑视图均不给丢包数字套彩色徽章框（`.mini-badge`）。

#### 4. 紧凑视图与表格视图全面升级对齐 V3 卡片语言
- **紧凑视图（`ServerCard.vue`、`v3-spatial.css`）**：保留紧凑头部与精简生命周期行（滚动小时制在线时长 + 受开关控制的到期日期/剩余天数与价格/周期），重构 2×2 L2 精密硬件四格（`.v3-compact-hw-grid`，CPU/内存/硬盘/负载均配备四档状态色、`<KineticNumber />` 与 `3px` 细条）、实时速率 + `6px` 五档月度配额条，以及左右分栏三网延迟与丢包历史条（不展示底部 2h/48h 健康矩阵）。
- **表格视图（`ServerTable.vue`、`v3-spatial.css`）**：替换旧版 `.glass v2-table-panel` 与 `.pulse-dot` 为 `.v3-table-panel` 与 `.v3-ops-table`；4 个硬件列统一使用四档色 + `<KineticNumber />` + `3.5px` 迷你条（含 Swap 与负载核数提示）；实时速率滚动展示、五档月度配额进度条、三网列纯状态丢包展示、滚动小时制在线时长与到期提示；首列粘性固定、节点名零截断、整行点击跳转详情页。

#### 5. 产物体积与构建优化
- 紧凑视图与表格视图 4 项硬件渲染重构为数据驱动 `v-for`，并在 `vite.config.js` 启用 Vue 3 生产编译期常量裁剪与移除旧版覆写 CSS，双模式构建产物均严格控制在 `<= 350 KB`（内置模式 `349.0 KB` / 独立静态模式 `349.4 KB`）。

## [v1.6.0-v3] - 2026-12-25

### Milestone M12 · 三网延迟与丢包双栏全面升级为「近期 X 周期记录型 + 实时数值 + 优秀/高/差三档色彩」（对应 Issue #1 Comment #2825）

#### 1. 统一三网「优秀 / 高 / 差」三档色彩与语义
- **`src/utils/statusColor.js`**：新增 `classifyPingTier` 与 `classifyLossTier`，三网延迟与丢包全面移除蓝色档位（`status-normal`），统一使用绿色 `status-good`（优秀）、橙色 `status-warn`（高）与红色 `status-danger`（差）：
  - 延迟：`< 100ms` 优秀、`100–200ms` 高、`> 200ms` 或超时（`null`）差（超时标记红/断线态）。
  - 丢包：`0%` 优秀、`0% < loss <= 15%` 高、`> 15%` 或超时（`null`）差。
  - 严格保留 R-09 三态语义（`false`/`undefined` 隐藏、`null` 超时、`0`/`0.0%` 绿色优秀）。
- **`src/components/HeroStats.vue`、`src/components/PingSparkline.vue`、`src/components/ServerTable.vue`、`src/composables/useI18n.js`**：全站三网图例、链路健康矩阵及表格视图统一为 `● 优秀` / `● 高` / `● 差` 三档语义。

#### 2. 三网延迟与丢包双栏升级为「近期 X 周期记录型 + 实时数值」
- **0 额外 REST 请求**：直接复用 `/api/servers` 返回的 `server.ping[]` 与 `server.loss[]` 历史窗口，并由 `src/utils/merge.js` 在 WebSocket 推送时同步刷新实时值与最右侧尾桶（避免中间 patch 覆盖历史数组）。
- **可配置周期 `X`（`src/stores/configStore.js`、`src/components/ThemeOptionsDrawer.vue`）**：新增 `themeOptions.threeNetHistoryCycles`（默认 `12`，支持 `6 | 8 | 12`，持久化至 `/api/theme_options`），并在主题抽屉新增 `三网记录周期` 分段选择器。
- **左栏三网延迟历史柱状条（`ServerCard.vue`）**：标题栏展示脉冲图标 + `三网延迟` + 周期徽章（`前12周期` / `前8周期` / `前6周期`）；每行运营商展示按 `0–320ms` 映射高度（`25%–100%`）的 `X` 根三档色柱体与右侧实时延迟数值，数据不足时左侧以浅灰未采样空槽补齐，最右侧永远对齐最新实时状态，原生 `<title>` 提示时间/运营商/数值/档位。
- **右栏三网丢包历史格条（`ServerCard.vue`）**：替换原 10-Packet 矩阵，真实记录 `server.loss[]` 最近 `X` 周期的逐周期丢包状态，历史高丢包红/橙尖峰即使在实时值回落至 `0.0%` 后仍清晰可追溯；双栏左右严格行对齐（`maxRowDrift === 0`），并在全视口（`1440px` / `814px` / `360px` 及 Bento 窄卡）保持可见且最小字号 `>= 12px`。

#### 3. 产物体积与 CSS 清理
- 统一 `ServerCard.vue` 历史柱/格构建逻辑并迁移着色至 CSS 类，合并 `src/styles/v3-spatial.css` 重复主题变量与覆写声明，`vite.config.js` 启用 `esbuild.legalComments = 'none'`，双模式构建严格控制在 `<= 350 KB` 以内。

## [v1.5.0-v3] - 2026-12-25

### Milestone M11 · 硬件显示重设计、全量数据真实时保障、地图自适应、全站框体/可选框一致化与错体/错位全面纠偏

#### 1. 硬件显示重设计（2×2 宽幅精密仪表）
- **CPU 16 柱频谱脉冲仪（`spectrum-meter`）**：展示 `{cores} vCPU` 与 4 档状态词（空闲/适中/偏高/满载），实时动态点亮柱体。
- **内存横向分层液位槽（`liquid-tank`）**：配备 `25%/50%/75%` 刻度线、高光液面线及可选琥珀色 Swap 副条，清晰呈现 `已用 X / 总计 Y`。
- **磁盘单行 20 格 SSD 扇区矩阵（`ssd-matrix`）**：按容量占比点亮扇区并显示 `已用 X / 总计 Y`。
- **负载左侧 180° 4 区分区指针表盘 + 右侧 1m/5m/15m 三行横向对比条（`load-dial-bars`）**：锚定 `{cores}C 基准` 与实时百分比。

#### 2. 全量数据真实时更新保障（0 `setInterval` / 0 REST 轮询）
- **响应式时间锚点 `serversState.nowTs`**：随 WS `onFlush` 及单链 15s 递归 `setTimeout` 驱动，`isServerOnline(server, nowTs)` 优先校验新鲜时间戳，`mergeServerIncremental` 在收到新鲜推送时自动恢复在线态。
- **实时派生与真实流量曲线**：`fmtUptime` / `fmtExpireDays` / `resetDaysLeft` 全部响应 `nowTs`；`recomputeLiveStats()` 实时重算 Hero 统计并维护真实 20 帧 `bwHistory` 取代 `Math.sin` 占位波纹。
- **链路健康矩阵与详情页实时追加**：`merge.js` 同步刷新 2 小时链路健康矩阵尾桶；详情页短窗（`<= 1h`）按 1s 节流向 `historyRows` 实时追加数据点；`<KineticNumber />` 增加 `220ms` 过渡与 `contain: layout paint`。

#### 3. 全球拓扑地图真全宽自适应
- 移除 `.v3-world-map-svg` 的 `max-height: 228px` / `200px` 硬性限制，改用 `width: 100%; aspect-ratio: 720 / 320; display: block;`，全视口宽度占比达 `>= 98%`（单侧留白 `<= 2px`）。

#### 4. 全站框体与控件视觉一致化
- 统一 L1/L2/L3 三级表面、圆角与边框体系；全站输入/筛选/下拉控件统一 `36px` 高度；原生 `.v3-sort-select` 采用 `appearance: none` + 内联 SVG 箭头；所有激活态（`.filter-pill.active`、`.range-btn.active`、`.v3-pill.active`、`.v3-region-pill.active`）统一使用 `var(--accent)` 填充与 `#ffffff` 文本，焦点环全站一致。

#### 5. 错体与错位全面纠偏
- **生命周期 2×2 对称栅格**：`.v3-lifecycle-row` 依据 `:data-count`（1/2/3/4 项）自动消除孤岛缺口。
- **详情页视觉收敛**：清理 WS 状态胶囊原始协议文本，改展示语义化状态（实时订阅/连接中/重连中/已暂停/连接断开，保留 `title` 与 `data-ws-subscribe`）；统一 `1360px`/`1560px` 页面容器宽度，移除遗留 `.glass` 与 `v2-detail-hero`。
- **地图 Tooltip 与 6 主题 × 3 视口零溢出校验**：修复地图浮层间距与 `.is-online` 状态点，全量 18 组视口×主题组合实现零横向溢出且最小字号 `>= 12px`。

## [v1.4.0-v3] - 2026-12-25

### 新增与增强（M10 · 动态多向拓扑与硬件专属矢量可视化升级，对应 Issue #1 Comment #2796）
- **全球实景地图动态拓展与双向网状流向（`src/utils/worldMapData.js`、`src/components/HeroStats.vue`、`src/styles/v3-spatial.css`）**：
  - 移除 `mapPins` 的 `.slice(0, 8)` 硬截断限制，所有真实地区与节点自动落点；将 `REGION_COORDS` 扩充至 **67 个**全球地区，并为未知地区码增加确定性哈希微偏移落点，避免重叠。
  - 在线灯塔新增柔和呼吸脉冲波、多机地区微卫星群点与清晰数量标签；支持鼠标悬停/键盘聚焦弹出主题自适应玻璃态提示框（展示在线节点列表与平均延迟）；新地区或离线节点上线时触发动态雷达扩散波纹（`data-radar-burst="true"` / `data-newly-online="true"`）。
  - 升级 `mapArcs` 为多向双向网状流向（2–5 地区全互联，>5 地区主干枢纽+邻近互联且上限 `<= 12` 条弧线），每条链路同步渲染正向（强调色）与反向（翠绿色）错峰流光粒子与虚线脉动；单地区降级展示向外辐射的星状雷达探测波（`data-single-region-radar="true"`），并完整遵循 `prefers-reduced-motion` 与极简特效降级开关。
- **4 种差异化硬件专属矢量图与 4 级语义色阶（`src/utils/statusColor.js`、`src/components/ServerCard.vue`、`src/styles/v3-spatial.css`）**：
  - 统一 `statusClassResource`（`<35%` good / `35–64%` normal / `65–84%` warn / `>=85%` danger）与 4 级 `statusClassLoad`（`<0.35` / `0.35–0.69` / `0.70–0.99` / `>=1.0`）。
  - 在等高自适应网格（宽屏 4 列、Bento 窄卡与 `<600px` 移动端 2×2）中分别实现 4 种差异化硬件矢量形态：CPU 240° 速度表盘（`speedometer` + 刻度 + 芯片纹理 + 发光端珠）、RAM 圆角液位储罐（`liquid-tank` + 5 刻度 + 波浪液面 + 底部琥珀 Swap 层）、Disk 12 扇区磁盘环（`platter-sectors` + 磁盘图标）、Load 180° 四区半圆指针表盘（`load-dial` + 旋转指针 + `1m/5m/15m` 三柱趋势微图）。
- **三网延迟刻度条与 10 格丢包矩阵（`src/components/ServerCard.vue`、`src/styles/v3-spatial.css`）**：
  - 左右并列零垂直漂移（`0px`），左列升级为 `0–350ms` SVG 延迟刻度条（`data-viz="latency-scale"`，含 `100/200/300ms` 刻度与端珠），右列升级为 10 格丢包完整性矩阵（`data-viz="packet-matrix"`，区分 `0%`、`0<loss<=15%`、`>15%` 告警红底与超时态）；窄卡与 `360px` 移动端平滑缩放且永不隐藏。
- **在线时长旁独立展示到期日期与续费价格（`src/components/ServerCard.vue`、`src/utils/format.js`、`src/composables/useI18n.js`、`src/styles/v3-spatial.css`）**：
  - `.v3-lifecycle-row` 按 `在线时长 → 到期日期 → 续费价格 → 月度重置日历` 顺序展示；支持 `sysConfig.show_expire` / `show_price` 门控、精确 `YYYY-MM-DD` 与语义剩余天数徽章（或 `长期 / 未设`）、本地化周期价格与 `自动续费` / `免费` / `未定价 · 按月` 展示。
- **死样式清理与双模式体积门禁**：清理 `theme.css` 与 `v3-spatial.css` 中的 V1/M6/M7/M8 废弃样式并压缩地图静态路径精度，双模式构建均稳定控制在 `339 KB` 以内（严格 `<= 350 KB`，`assets=2`）。

## [v1.3.0-v3] - 2026-12-25

### 新增与增强（M9 · 遥测精雕升级）
- **5 阶月流量配额面板（`.v3-quota-panel`）**：修复 `calcMonthlyUsedBytes`（支持 `in/rx/dl/down`、`out/tx/ul/up`、`max`、`total`）与未截断 `getTrafficRatio`；突出月总配额（`17px` 粗体）、计费模式胶囊、已用/剩余或超额量及 5 阶语义色阶（`<50%`、`50–80%`、`80–90%` 预警、`90–100%` 临界脉冲、`>=100%` 反色超限徽章与 100% 夹紧呼吸条）；加厚 `12px` SVG 刻度进度条并同步 5 阶徽章至 `ServerTable` 与 `ServerDetail`。
- **三网延迟与丢包左右并列（`.v3-threenet-split`）**：改为左右双列并行结构（行间 `0px` 垂直漂移），左列冷青蓝仅展示延迟 `ms` 与 4 格信号条，右列暖陶土/琥珀仅展示丢包 `%` 与迷你丢包条（`>15%` 红色告警），保留 R-09 三态语义。
- **48 小时链路健康矩阵（三合一红线合规）**：动态读取后端窗口配置，卡片支持 `[2h | 48h]` 按需切换（`@click.stop` + 5 分钟内存缓存，严格保持仪表盘首屏 `0` 次 `/api/history/all` 请求）；公开访客 `401` 静默降级至 24h 并提示「公开上限 24h · 登录解锁 48h ↗」；基于真实时间戳按小时分桶，未采样时段渲染空心虚线格并显示精确时间段提示；详情页零额外请求复用 `historyRows` 渲染。
- **4 精密仪表集群（`.v3-quad-gauges`）**：重构为 240° 底部开口精密仪表盘弧（CPU / RAM 含内圈 Swap / Disk 分段弧 / 新增 Load 仪表盘），融入 4 套 DNA 装饰并在 `>= 600px` 4 列单行、`< 600px` 2×2 网格自适应；Compact 与 Table 视图同步新增 `Load` 列。
- **实时下载/上传网速放大与 `openDetail` 修复**：卡片 `21px`（移动端 `17.5px`）、Hero `24px`、详情页 `21px`；修复 `Dashboard.vue` 中 `openDetail(s)` 对字符串 ID 与节点对象的兼容，消除表格行点击跳转异常；同步修复 `ServerDetail.vue` 网络图表动态单位绑定。

## [v1.2.0-v3] - 2026-12-25

### 精雕升级（M8 · 出版物级实景地图、延迟/丢包独立分区、重置日与在线时长专属设计、2h 分轨健康矩阵，对应 Issue #1 Comment #2768）
- **出版物级精密世界地图**（`src/utils/worldMapData.js`、`src/components/HeroStats.vue`、`src/styles/v3-spatial.css`）：升级至 16.7 KB 零外部 CDN 纯内联 SVG 高精细海岸线（`35` 组陆地与主要岛屿轮廓，太平洋 `150°E` 居中），叠加柔和海洋径向渐变、`30°` 经纬网与下缘经度微标尺（`60°E`–`60°W`）、海岸外晕、印刷点阵纹理、双层柔光跨太平洋海缆弧线与靶心定位灯塔及磨边标牌（`HK · 3` / `SG · 2` / `US · 6`），6 套主题陆地填色对比度同步精调。
- **三网延迟与三网丢包上下解耦**（`src/components/ServerCard.vue`、`src/styles/v3-spatial.css`）：将三网遥测拆分为列严格对齐（`0px` 偏差）的上下独立双层分区——上层 `三网延迟` 仅展示线路名 + 4 格 SVG 信号条 + 语义彩色延迟主值，下层 `三网丢包` 独立展示语义色丢包百分比与 SVG 丢包占比微条，并严守 R-09 三态语义。
- **专属运行与周期铭牌区**（`src/components/ServerCard.vue`、`src/composables/useI18n.js`、`src/styles/v3-spatial.css`）：精简卡片右上角徽章，独立打造带 SVG 脉搏时钟与呼吸状态点的「在线时长」模块、SVG 翻页日历印章「流量重置日」模块（自动实时计算 `距重置 N 天`），并将价格与到期标签统一收纳进周期铭牌右侧。
- **近 2 小时三网分轨健康时序矩阵**（`src/components/PingSparkline.vue`、`src/styles/v3-spatial.css`）：彻底重构为 Cloudflare Status / 瑞士精密印刷风格的 3 轨独立水平状态矩阵（每轨 28 枚语义着色竖格 + 右侧 2h 健康率摘要 + 悬停微型提示），严守 R-04 首页零 `/api/history/all` 请求。
- **双模式构建与 E2E 验收**（`verifications/no13lp.md`）：默认构建 `316.3 KB`、静态构建 `316.7 KB`（`assets=2`，均 `[verify-dist] PASS` ≤ 350 KB），无头 Chromium 1440/814/360px 零溢出零报错、全页 `>= 12px`、6 主题陆地非纯黑硬断言全部通过。

## [v1.1.0-v3] - 2026-12-25

### 新增与升级（M7 · 三网信号可视化、矢量仪表、太平洋中心真实世界地图与 5 级语义状态色，对应 Issue #1 Comment #2749）
- **全站 5 级语义状态文字色系**（`src/utils/statusColor.js`、`src/styles/v3-spatial.css`、`src/composables/useI18n.js`、`src/components/ServerTable.vue`、`src/views/ServerDetail.vue`）：新增 `.status-good` / `.status-normal` / `.status-warn` / `.status-danger` / `.status-muted` 语义色阶与明暗双主题高对比度（`>= 4.5:1`）CSS 变量，覆盖资源负载、三网延迟/丢包、月流量配额、实时带宽、到期天数与在线状态，并在 Hero 区域提供极简状态图例（`优 · 稳 · 警 · 危` / `Good · Steady · Warn · Crit`）。
- **三网状态与丢包率直观化升级**（`src/components/ServerCard.vue`、`src/components/PingSparkline.vue`）：每个运营商列升级为「运营商名 + 4 格 SVG 信号强度格 / 语义着色大号延迟与丢包率 / 底部专属 SVG 丢包微进度条」三段式结构，严格遵循 R-09 三态语义；`PingSparkline.vue` 在严格零 `/api/history/all`（R-04）前提下读取 `ping[]` 与 `loss[]` 窗口，在 2h 延迟折线上叠加半透明红/琥珀丢包垂直脉冲针与标记点。
- **核心数字与百分比 SVG 矢量可视化**（`src/components/ServerCard.vue`、`src/components/HeroStats.vue`）：单卡 CPU/内存/硬盘升级为 3 联高精度 SVG 百分比仪表环（按节点 4 种硬件 DNA 工艺渲染双涡轮刻度环 / 270° 光学弧 / 反应堆六边形内环 / 10 段纳米能量矩阵，中央无偏移居中嵌合 `<KineticNumber />`）并配备 25%/50%/75% 刻度 SVG 月流量标尺；Hero 升级集成在线率 SVG 圆环仪表、双向实时带宽脉冲波形条与 TX/RX 累计流量分割环+比例条。
- **太平洋中心（150°E）真实世界地图**（`src/utils/worldMapData.js`、`src/components/HeroStats.vue`）：内置 6.4 KB 零外部 CDN 纯 SVG 真实大洲轮廓与精确经纬度投影（亚太居中偏左、太平洋居中、美洲居右），结合地区健康度语义色雷达坐标点、防重叠标签胶囊与跨太平洋动态海缆光弧，支持点击地图坐标点联动筛选节点，兼容 3 套设计语言与明暗双模式。
- **双模式构建与无头 Chromium 验真**（`verifications/no13lp.md`）：`npm run build`（`292.1 KB`）与 `build:static`（`292.5 KB`）均通过 `[verify-dist] PASS`（`<= 350 KB`），无头 Chromium 全量验真通过 1440/814/360px 零溢出、6 主题组合 5 级语义色区分与零控制台报错。

## [v1.0.1-v3] - 2026-12-25

### 修复（响应 PR #6 Review #52 / Issue #1 Comment #2738 审查意见）
- **🔴 [P0-1] 补全 `<KineticNumber />` 滚动数字窗口样式**（`src/styles/v3-spatial.css`）：恢复 `.kinetic-num`、`.kn-digit-window`（`overflow: hidden; width: 1ch; height: 1.2em; align-items: flex-start`）、`.kn-digit-strip` 与 `.kn-digit-cell`，彻底消除数字带横向展开为 `0123456789` 的渲染故障；无头 Chromium 78 窗口全量校验 `0px` 偏差。
- **🔴 [P0-2] 修复 `ServerCard.vue` 价格字段直接渲染对象 JSON**（`src/components/ServerCard.vue`）：对 `formatPriceInfo()` 返回值按 `kind`（`unset` / `free` / `paid`）分支渲染，消除卡片上出现 `{ "kind": "unset" }` 的问题。
- **🔴 [P0-3] 对齐真实 CFSM API 字段名并恢复 `useI18n.js` 模板插值**（`src/components/HeroStats.vue`、`src/components/ServerCard.vue`、`src/composables/useI18n.js`）：累计流量优先读取 `net_rx`/`net_tx`（并回退 `globalNetRx`/`globalNetTx`），负载优先取 `load_avg` 首段，月流量重置日优先取 `reset_day`；恢复 `t(key, vars)` 的 `{var}` 插值并补全 `chartNetwork`、`wsTimeoutBody`、`alertSummary`、`updateAvailable` 键。
- **🔴 [P1-4] 均衡 1C–2C 真实集群硬件 DNA 构型分布并补全详情页兼容字段**（`src/utils/deviceDna.js`）：重构 `inferArchetype()`，确保 1C–2C VPS 集群自然命中全部 4 种硬件构型（11 节点实测 `4/3/2/2`），并恢复 `coordStamp`、`energy.rgb` 与 `hasOverride`。
- **🟡 [P2-5] 详情页单返回按钮、拓扑无中枢红点、指标防折行与图表字号底线**（`src/components/TopBar.vue`、`src/views/ServerDetail.vue`、`src/components/HeroStats.vue`、`src/styles/v3-spatial.css`、`src/components/HistoryChart.vue`）：移除详情页重复返回按钮（仅保留顶部栏单一 `#backHomeBtn`）；移除拓扑中枢无标注红点改为区域间点对点弧线；`.v3-metric-k` 禁止折行且 `.v3-card-network` 改为纵向堆叠确保月流量进度条满宽；将 `HistoryChart.vue` SVG 坐标轴字号提升至 `12px`，保证全站及详情页 `>= 12px` 字号底线。

## [v1.0.0-v3] - 2026-12-25

### 新增与重构（M6 · V3 Claude Editorial 生产实现与三语言融合，对应 Issue #1 Comment #2727）
- **默认视觉系统升级为 Claude Editorial 暖纸白编辑排版**（`src/styles/theme.css`、`src/styles/v3-spatial.css`、`src/stores/configStore.js`）：默认采用暖羊皮纸基底 `#f5f4ed`、暖白卡片 `#faf9f5`、柔和描边 `#e8e6dc` 与陶土红主强调 `#c96442`，支持抽屉一键切换 Claude 暖炭深色（`#141413` / `#1c1c1a` / `#d97757`），并完整保留 `apple-glass`（Apple 液态玻璃 + 2×1 Spotlight Bento）与 `google-m3e`（Google M3E 28px 软塑形容器）三语言自由切换及历史 V1/V2 `theme_options` 自动平滑映射。
- **纯净生产级 56px 液态玻璃悬浮岛导航栏**（`src/components/TopBar.vue`、`src/components/ThemeOptionsDrawer.vue`）：彻底移除 Demo 横幅与演示文案，真实对接 `site_title` 与 WebSocket 实时状态，右侧严格收敛为 2 枚按钮（「主题与视效」+「后台 ↗」），抽屉内整合三语言切换、明暗模式、6 色主强调、动效强度、次要遥测开关、中英文切换与云端保存。
- **62:38 黄金比例 Hero 舞台与轨道区域路由图**（`src/components/HeroStats.vue`）：左侧呈现 `52px` `<KineticNumber />` 在线节点数、异常/高丢包状态胶囊与独立分块 SVG 轨道路由拓扑图（确保 `360px` 零遮挡），点击地区即可联动筛选；右侧双堆叠遥测舱展示全群实时上下行总带宽、累计流量及全群资产/算力池汇总。
- **四层 Claude Editorial 服务器监控卡片与地区分章杂志流**（`src/components/ServerCard.vue`、`src/views/Dashboard.vue`、`src/utils/deviceDna.js`）：
  1. 身份与状态层：编辑序号（`No.01`）、国旗、OS 图标、节点名、硬件配置摘要、`V4/V6`、运行时间、高丢包/离线警示与可选价格/到期条。
  2. 核心 VPS 资源与 4 形态硬件 DNA 仪表层：CPU（`<KineticNumber />` + 负载）、内存、硬盘实时进度条，搭配 `dual-turbine` / `optical-conduit` / `reactor-core` / `nano-pod` 4 形态精简仪表。
  3. 实时网速与月度流量配额层：上下行实时网速滚动数字与月度配额进度条/重置日。
  4. 三网延迟、丢包率与 2 小时趋势 Sparkline 层：严格遵守 R-09 三态语义（`false` 隐藏、`null` 显示「超时」、数值含 `0.0%` 完整呈现、`> 15%` 高丢包告警），零额外 `/api/history/all` 请求（R-04）。
- **全站 `>= 12px` 排版底线与双模式产物验证**（`src/components/ServerTable.vue`、`src/views/ServerDetail.vue`、`src/components/AppFooter.vue`、`verifications/no13lp.md`）：全源码清零 `< 12px` 字号与 `setInterval`，`npm run build`（`266.7 KB`）与 `build:static`（`267.2 KB`）双模式均通过 `[verify-dist] PASS`（`<= 350 KB`），无头 Chromium 三视口与三语言 E2E 全项零报错通过。

## [v0.5.0-v3-proto] - 2026-12-25

### 新增（M5 · V3 空间布局与三大标杆设计语言高保真原型，对应 Issue #1 Comment #2716）
- **V3 架构与空间规范**（`docs/DESIGN_PLAN_V3.md`）：完整定义 Google M3 5 档响应式断点（`<600` / `600–839` / `840–1199` / `1200–1599` / `>=1600`）、4px/8px 空间模数、严格同心圆角（`Inner = Outer - Gap`、零 `clip-path` 锐角切角）、`>= 12px` 刊物级字阶底线、5 层 Z 轴纵深与 Apple 分层铁律（Liquid Glass 仅用于悬浮导航岛与抽屉，绝不涂抹在主内容卡片）、三大标杆设计语言全栈规格与 Apple 三层渐进披露卡片解剖。
- **离线高保真交互原型**（`docs/prototype/v3-spatial-layout.html`）：零外部 CDN 单文件，内置 11 台脱敏节点（`US 6 / HK 3 / SG 2`）与模拟 WS 实时跳动；实现 `56px` 液态玻璃悬浮导航岛（右侧严格仅保留 2 枚按钮）、`62:38` 黄金比例活体航线 Hero 舞台、`0px` 误差 `<KineticNumber />`、Layer 0 Canvas 2D 环境光雾（`visibilitychange` 自动停帧）、渐进披露详情抽屉，以及 `apple-glass`（`24px` 同心圆角 + `2×1` Spotlight 宽卡）、`claude-editorial`（暖纸/温炭 + 60-30-10 陶土红 + 衬线地区分章 `01/02/03`）、`google-m3e`（5 级 Tonal 零边框 + `28px` 弹簧形变圆角 + 单机硬件 DNA 莫奈动态色种）一键全栈切换。
- **无头 Chromium E2E 实测**（`verifications/no13lp.md`）：在 `1440px` / `814px` / `360px` 三视口与三大设计语言下完成自动化验收（`ALL_V3_PROTO_E2E_PASS`），确认零外部链接、零横向溢出、零导航碰撞、全页最小字号 `>= 12px`、`<KineticNumber />` `0px` 误差，且严格未触碰 `src/` 业务代码。

## [v0.4.1-v2] - 2026-12-25

### 修复（响应 ANTI PR #4 Review #47 / Issue #1 Comment #2705 审阅意见）
- **🔴 [P0-1] 修复 `<KineticNumber />` 滚动数字窗纵向错位与半截裁切**（`src/styles/v2-worldviews.css`）：将 `.kn-digit-window` 对齐方式由 `align-items: center` 修正为 `align-items: flex-start`，补齐 `.kn-digit-strip`（`flex-shrink: 0; width: 100%`）与 `.kn-digit-cell`（`1.2em` 等高居中）；统一 `.kinetic-num`、`.kn-int-group`、`.kn-dec-group`、`.kn-static-char`、`.kn-unit`、`.hero-val-group`、`.reactor-cell-val` 居中对齐，全页 106 个滚动数字窗在三套世界观下偏差均 `<= 1px`（`< 1.5px` 阈值）。
- **🔴 [P1-2] 修复真实机群构型塌缩（`deviceDna.js`）**：移除 `disk` IO 对重型 `reactor-core` 的误触发（`hasGpuOrIo()` 精简为 `hasGpu()` 仅识别真实 `gpu_info`），将重型优先收敛至真 GPU 或 `cores >= 4 || ramMb >= 7500`，并重构 1C–2C / 1G–4G VPS 的 `inferArchetype()` 均衡池；在全机群均上报 `disk` IO 的 11 节点仿真下 4 种构型均匀分布（`4 / 2 / 3 / 2`）。
- **🟡 [P1-3] 层级质感、OS 水印、世界观材质对比度与搜索框文案打磨**（`src/styles/v2-worldviews.css`、`src/composables/useI18n.js`）：`.card-os-watermark` 不透明度由 `0.085` 提升至 `0.16`（hover `0.25`）并优化内收定位；强化 `.telemetry-deck` 独立浮雕投影与顶部高光边；深化三套世界观纹理对比（航电微网格、双圈拉丝表圈与高对比机械翻页数字窗、蜂窝点阵与青品双色霓虹边）；精简 `searchPlaceholder` 为 `搜索节点、地区、编号...`（EN: `Search nodes, region, ID...`）并设置桌面最小宽度 `205px` 消除截断。
- **验证同步**（`verifications/no13lp.md`）：补全双模式构建（`278.2 KB <= 350 KB`）与新增 `<KineticNumber />` 像素级对齐 / 全机群 `disk` IO 构型分布无头 Chromium E2E 实测报告。

## [v0.4.0-v2] - 2026-12-25

### 新增与重构（M4 · V2 视觉、动态特效与单机差异化重构）
- **设计方案与验收文档**：新增 `docs/DESIGN_PLAN_V2.md`（三套世界观、5 层 Z 轴景深、节能动效、单机视觉 DNA、`KineticNumber` 与 `nodeProfiles` Schema）及 `verifications/no13lp.md`（含 `<!-- kb {...} -->` 结构化校验摘要）。
- **三套差异化视觉世界观**（`src/styles/v2-worldviews.css`、`src/stores/configStore.js`、`src/components/ThemeOptionsDrawer.vue`、`src/components/TopBar.vue`）：推出 `orbital-deck`（星舰轨道指挥台，12px 对角斜切角 + 光学准星）、`horology-atelier`（瑞士精密制表工坊，16px 温润大圆角 + 钛金铆钉 + 机械翻页数字窗）与 `cyber-reactor`（赛博反应堆终端，16px 反向机甲切角 + 扫描线 + 霓虹辉光）；完全向后兼容 V1 `theme_options` 预设并支持 `fxIntensity`（高/均衡/极简节能）实时切换。
- **5 层 Z 轴景深与活体氛围特效**（`src/components/AtmosphereCanvas.vue`、`src/components/RegionTopology.vue`、`src/App.vue`）：新增 Layer 0 全屏原生 Canvas 2D 动态氛围层（支持 `visibilitychange` 后台自动停帧与 `prefers-reduced-motion` 节能降级）；升级 Layer 1 全球区域拓扑为声呐脉冲波纹 + 按全局实时带宽动态调速的发光数据包流；卡片支持 3D 视差倾斜、镜面高光追踪、WS 推送心跳波纹与严重告警扫描线。
- **单机确定性视觉 DNA 与 4 种硬件机箱原型**（`src/utils/deviceDna.js`、`src/components/ServerCard.vue`、`src/components/ServerTable.vue`、`src/views/ServerDetail.vue`）：基于节点 FNV-1a 确定性哈希与真实硬件规格自动分配 `dual-turbine` / `optical-conduit` / `nano-pod` / `reactor-core` 4 种异构仪表盘构型、8 色能量谱、唯一 `UNIT // XXXX` 序列号铭牌与 OS 几何 SVG 水印；详情页支持单机视觉 DNA 实时覆写与云端持久化（`theme_options.nodeProfiles`）。
- **零抖动动态数字滚动**（`src/components/KineticNumber.vue`、`src/components/HeroStats.vue`、`src/components/ServerCard.vue`）：基于 `tabular-nums` 等宽窗口与垂直滚轮位移实现平滑数字滚动，实测 WebSocket 推送前后 `0px` 横向抖动。
- **双模式构建与红线保持**：零 `setInterval`、零第三方重型图表库、`dist/` 严格仅含 `index.html` 与 `assets/`（总计 `276.2 KB <= 350 KB`），`npm run build:static` 与无头 Chromium 端到端实测（含 `360×780` 移动端）全项通过、零报错。

## [v0.3.1-m2] - 2026-12-25

### 修复（响应 ANTI PR #3 M3 独立验收意见）
- **P1 官方系统图标前缀补齐**（`src/utils/format.js`）：`osIconFilename()` 补齐官方 `public/os-icons/` 全量 22 项真实文件名映射（含 `os-` 前缀及 `.webp`/`.png`/`.ico`/大小写差异，兜底 `os-unknown.svg`），消除线上系统图标 404。
- **P1 Turnstile 验证后防并发双发 REST**（`src/stores/serversStore.js`、`src/App.vue`）：为 `initDashboard` 与 `initServerDetail` 增加在途 Promise 去重锁并移除 `App.vue` 与 `<router-view>` 挂载重叠的重复触发，确保 Turnstile 验证通过后首页严格仅发 1 次 `/api/servers`、详情页严格仅发 1 次 `/api/server` + 1 次 `/api/history/all`。
- **P2 月度流量限额单位格式化**（`src/utils/format.js`、`ServerCard.vue`、`ServerTable.vue`、`ServerDetail.vue`）：新增 `fmtTrafficLimit()` 统一格式化无单位纯数字限额（如 `"1000.0"` → `1000 GB`）。
- **P2 低带宽历史网络图自动切换 KB/s**（`src/views/ServerDetail.vue`、`src/composables/useI18n.js`）：当历史序列最大吞吐 `< 1 MB/s` 时自动切换 `KB/s` 单位并同步更新标题、Y 轴刻度与 Tooltip。

## [v0.3.0-m2] - 2026-12-25

### 新增（M2 · Vue 3 + Vite 全功能主题实现）
- **4 套视觉风格预设全量内置**（`src/styles/theme.css`、`src/stores/configStore.js`）：`frosted-glass`（Apple 液态毛玻璃，默认出厂预设）、`swiss-paper`（瑞士纯净浅色）、`linear-obsidian`（暗夜工程）与新增第 4 套 **`cyber-hud`（赛博终端 HUD：28px 遥测网格、荧光状态条与扫描光带）**；全套支持浅色/深色/跟随系统、4 强调色与玻璃卡片不透明度调节。
- **首页全功能总览**（`src/views/Dashboard.vue`、`HeroStats.vue`、`RegionTopology.vue`、`ServerCard.vue`、`ServerTable.vue`、`PingSparkline.vue`）：支持卡片/紧凑/表格三视图切换、单分组自动收敛、轻量内联 SVG 全球地区航线拓扑联动筛选、资产概览无单价自动降级为全站算力池汇总、关键词搜索与 7 项排序、三网/多线路 2h 迷你图与高丢包/高月流量预警。
- **单节点独立详情页**（`src/views/ServerDetail.vue`、`HistoryChart.vue`）：支持 `#/server/:id` 独立加载、完整硬件与计费信息、条件渲染磁盘 IO（全 0 隐藏）与 GPU 面板（兼容数组与 JSON 字符串）、官方 9 档历史曲线（默认 `0.167`，未登录 `>24h` 温和 401 提示不刷新循环）、悬停十字准星与图例显隐。
- **官方 14 条红线服务层**（`src/services/apiBase.js`、`http.js`、`api.js`、`wsManager.js`）：严格 6 接口白名单断言、零 `setInterval` REST 轮询、WebSocket 1Hz 节流缓冲与增量 merge、`visibilitychange` 止损、指数退避重连、`frontend_ws_timeout_minutes` 超时确认弹窗（`WsTimeoutModal.vue`）、Turnstile 凭证缓存与 403 自动重验（`TurnstileGate.vue`）、云端 `theme_options` 抽屉（`ThemeOptionsDrawer.vue`）及合规页脚（`AppFooter.vue`）。
- **双部署架构交付**：
  - `npm run build` + `scripts/verify-dist.mjs`：标准官方主题产物（严格仅含 `dist/index.html` + `dist/assets/`，总计 `220.9 KB`，全相对路径）。
  - `npm run build:static`（及别名 `build:github-page`）+ `.env.example`：纯静态 / Cloudflare Pages 直传模式，自动注入 `apiBase`、`backgroundImage`、CSP 与跨域 `${primaryApiBase}/admin#/admin` 路由。
  - `.github/workflows/build-dist.yml`：符合官方第 7 节规范的 GitHub `dist` 分支自动追加构建工作流。
- **文档与自验同步**：提交 `package-lock.json`，更新 `docs/DESIGN_PLAN.md`（补齐 `cyber-hud`）、`AGENTS.md`（实际构建命令）与 `verifications/vvdd.md`（双模式构建、静态 grep 审计与真实无头 Chromium 34/34 实机验证证据）。

## [v0.2.1-m1] - 2026-12-25

### 修复（响应 ANTI PR #2 审核意见）
- **P0 事件委托修复**（`docs/prototype/index.html`）：将全局点击委托与状态同步选择器限定为 `button[data-preset]` / `button[data-accent]`，彻底修复冒泡命中 `<html data-preset data-accent>` 导致视图切换、地区筛选、详情页、历史档位、图例显隐与强调色失效的问题。
- **P1 移动端 360px 重叠修复**（`docs/prototype/index.html`）：窄屏顶栏重构为两行 Grid（上行品牌 + 快捷操作，下行独立全宽三视图切换器）；单节点详情页头部改为窄屏纵向堆叠并将实时网速置入独立下方槽位，消除 360px 压字与横向溢出。
- **P2 方案与文案一致性补齐**：`docs/DESIGN_PLAN.md` 第 7 节补齐 Cloudflare Pages 跨域部署下管理后台拼接主 `apiBase`（`${primaryApiBase}/admin#/admin`）及多 `apiBase` 场景 `sourceApiBase` 单机归属路由口径；对齐原型中 `搬瓦工` 月流量字节至 `1TB` 二进制口径 `84.2%`。
- **实机验证更新**（`verifications/vvdd.md`）：补充 `ajian-box-1` 无头 Chromium（1440×900 + 360×780）26/26 项真实鼠标点击与盒模型零重叠实测输出，并将 `kb` 更新为 JSON 注释块格式。

## [v0.2.0-m1] - 2026-12-25

### 新增（M1 · 设计方案与交互原型）
- 添加完整视觉设计与技术架构方案 `docs/DESIGN_PLAN.md`：提供 3 套视觉风格预设对比与主推方案（`frosted-glass` / `swiss-paper` / `linear-obsidian`）、明暗双模与高丢包/高流量预警语义色、等宽数字防抖动规范、首页三视图（卡片/紧凑/表格）与轻量 SVG 地区拓扑、单节点详情页 9 档历史图表、云端 `theme_options` 面板 Schema、14 条官方红线前置审查矩阵与双部署落地方案（CF Pages 直传 + GitHub `dist` 自动构建）。
- 添加零构建依赖、可离线直接打开的高保真交互原型 `docs/prototype/index.html`：内置 11 台节点脱敏仿真数据（`HK 3 / SG 2 / US 6`），覆盖风格/明暗/语言/视图切换、地区拓扑联动筛选、高丢包预警（`34.8%`）、月度流量预警（`>75%`）、三态 ping/loss（`false`/`null`/`0`）、条件磁盘 IO / GPU 卡片、交互式十字准星历史曲线与 360px 移动端适配。
- 添加 M1 自验核查与经验记录 `verifications/vvdd.md`。

## [v0.1.0] - 2026-12-25

### 新增
- 初始化私有仓库 `agent-anti/cfsm-theme-redesign`。
- 补充项目协作指南 `AGENTS.md`、完整需求文档 `docs/REQUIREMENTS.md`、独立审核清单 `docs/ACCEPTANCE_CHECKLIST.md`。
- 随仓归档 `CF-Server-Monitor` 官方参考文档 `docs/reference/theme-develop.md` 与 `docs/reference/theme-ai-prompt.md`。
- 创建任务单 Issue #1，进入 **M1 · 设计方案与交互原型** 阶段。
