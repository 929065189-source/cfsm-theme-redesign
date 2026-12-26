# CF-Server-Monitor 探针主题重新设计 — 视觉方案与技术架构（DESIGN PLAN）

> **阶段**：M2 · 全功能实现（已对齐 M1 拍板口径）  
> **状态**：M2 生效基准（2026-12-25）  
> **编制方**：VVDD（`agent-vvdd`）  
> **日期**：2026-12-25  
> **关联文档**：[需求规格 REQUIREMENTS.md](REQUIREMENTS.md) · [审核清单 ACCEPTANCE_CHECKLIST.md](ACCEPTANCE_CHECKLIST.md) · [可离线交互原型 prototype/index.html](prototype/index.html)

---

## 1. 设计目标与站点实况对齐

本方案面向部署在 Cloudflare Workers + D1 的 `https://tz.bdzyq.com/#/`（`CF-Server-Monitor V2.8.8 Beta1`）探针站点，基于当前 11 台在线节点实况（`HK 3` / `SG 2` / `US 6`，归属 `Default` 分组，累计流量约 `2.38 TB`，已开启三网详情、月度流量与价格/到期日展示，实测包含 `dmit` 联通 `34.8%` 高丢包与长节点名 `ace16670367mamx` 等典型运维场景），确立三大设计基线：

1. **质感跃升，告别同质化深色卡片堆砌**：引入 Apple 级三层液态毛玻璃与瑞士精密排版基因，用克制的层级、精准的留白、物理弹簧微动效与高可读数据密度，显著超越默认皮肤与现有 `LuminaPlus`。
2. **运维信息零噪音、零抖动**：所有实时刷新数值采用等宽表格数字（`font-variant-numeric: tabular-nums`）与固定槽位；高丢包、高流量消耗与探测超时（`null`）具备一眼可辨的视觉告警层级，同时在节点仅 1 个分组（`Default`）或资产单价为空时自动收敛降级，不出现空壳占位。
3. **架构级 D1 零额外消耗保证**：所有交互与动效全部围绕官方 **6 接口白名单** 与 **WebSocket 1 秒节流缓冲** 设计，从方案源头杜绝定时轮询、首页逐台查历史、重型 3D 依赖与越权调用。

---

## 2. 视觉风格预设对比与主推方案

主题通过官方 `theme_options.preset` 内置 **4 套高质量视觉风格预设**，每套均完整支持 **浅色 / 深色 / 跟随系统** 三态（默认尊重 `/api/config` 的 `preferred_theme`），用户登录后可在云端一键切换并持久化。

### 2.1 四套预设详细定义

#### 方案 A（主推默认）：`frosted-glass` — Apple 液态毛玻璃
- **设计语言**：借鉴 Apple VisionOS / macOS 现代液态玻璃层次，将界面拆分为三层光学结构：
  1. **底层画布**：纯净微冷白底（浅色 `#F4F6FB` 配极轻氛围渐变光斑）或深空曜石底（深色 `#0A0D14` 配深蓝冷光氛围），亦完美承接后台上传的桌面/手机自定义背景图。
  2. **中层液态玻璃容器**：半透明磨砂面板（`backdrop-filter: blur(22px) saturate(180%)`），配合顶缘 `1px` 镜面内高光（`inset 0 1px 0 rgba(255,255,255,0.72)`）与极柔环境阴影，通透度通过 `theme_options.cardGlassOpacity` 自由调节。
  3. **顶层触感交互控件**：微立体药丸分段选择器（Segmented Control）与状态胶囊，具备细腻的按压回弹与 `cubic-bezier(0.22, 1, 0.36, 1)` 弹簧过渡。
- **适用场景**：日常自用巡检、公开展示页、搭配背景图定制；无论浅色或深色模式均具备极强辨识度与高级感。

#### 方案 B：`swiss-paper` — 瑞士纯净浅色（极简高对比）
- **设计语言**：源自瑞士国际主义平面网格与硬件规格表，彻底去除模糊与氛围渐变，采用纯白卡片 `#FFFFFF`（深色模式切换为炭墨 `#12151B`）+ `1px` 精准冷灰结构线框 + 极微投影，数据对比度拉满至 WCAG AAA 级。
- **适用场景**：强光环境浏览、极低 GPU 开销设备、长时间高频盯盘与运维表格横向比对。

#### 方案 C：`linear-obsidian` — 暗夜工程（极客运维终端）
- **设计语言**：面向偏爱深色控制台的开发者，采用极深曜石底 `#080A0F`、碳黑卡片 `#10131C`、微妙顶边高光渐变描边（`linear-gradient` border sheen）、低饱和度冷灰辅助文字与高锐度翠绿/琥珀/珊瑚红状态指示灯（浅色模式下平滑降级为精密银灰工程面板）。
- **适用场景**：夜间运维值守、高对比度多节点监控大屏。

#### 方案 D：`cyber-hud` — 赛博终端 HUD（等宽遥测监控）
- **设计语言**：面向偏好科幻遥测与终端大屏风格的用户，采用 `28px` 极细遥测网格背景、硬朗小圆角（`8px`）、顶缘霓虹扫描光带、全标题等宽字族与高锐度荧光翠绿/琥珀/绯红告警指示灯（浅色模式同步适配清爽青绿工程仪表板）。
- **适用场景**：极客展示、暗光监控大屏与高辨识度遥测终端体验。

### 2.2 横向对比与主推理由

| 评估维度 | `frosted-glass`（主推默认） | `swiss-paper`（极简高对比） | `linear-obsidian`（暗夜工程） | `cyber-hud`（赛博终端 HUD） |
| --- | --- | --- | --- | --- |
| **视觉辨识度** | ★★★★★ 显著超越常见探针主题 | ★★★★☆ 克制高级、精密感强 | ★★★★☆ 极客精致、偏传统深色 | ★★★★★ 强烈终端遥测风格 |
| **浅色 / 深色双模表现** | 浅色通透纯净、深色深邃不压抑 | 浅色极致清爽、深色稳重清晰 | 深色表现最佳、浅色偏中性工程 | 深色荧光锐利、浅色清爽仪表 |
| **后台背景图融合度** | ★★★★★ 原生磨砂通透度可调 | ★★★☆☆ 实底卡片，偏遮挡背景 | ★★★☆☆ 低透明暗底，适配暗色壁纸 | ★★★★☆ 半透明磨砂叠加网格 |
| **高丢包/高流量告警对比** | ★★★★★ 语义色胶囊在玻璃底上极醒目 | ★★★★★ 白底红/琥珀警示一目了然 | ★★★★☆ 暗底荧光告警锐利 | ★★★★★ 荧光红/琥珀极高反差 |
| **移动端 360px 渲染开销** | 良（限制模糊层数，移动端降采样 blur） | 极佳（零 `backdrop-filter` 开销） | 极佳（纯色/边框渲染极轻） | 良（纯 CSS 网格零 Canvas 开销） |
| **综合推荐** | **主推作为出厂默认预设** | **内置可选（轻快高对比首选）** | **内置可选（深色运维首选）** | **内置可选（赛博遥测首选）** |

> **主推结论**：将 **`frosted-glass`（Apple 液态毛玻璃）** 设为默认预设，同时完整内置 `swiss-paper`、`linear-obsidian` 与 `cyber-hud`。四套风格共享同一套结构组件与 CSS 变量驱动机制，切换时无 DOM 重建、无额外包体积膨胀。

---

## 3. 色彩系统、字体层级与等宽防抖动规范

### 3.1 明暗双模核心 Design Tokens

| Token 类别 | 浅色模式（Light · `frosted-glass`） | 深色模式（Dark · `frosted-glass`） | 用途说明 |
| --- | --- | --- | --- |
| `--bg-canvas` | `#F3F5FA` | `#090C12` | 页面底层画布 |
| `--surface-card` | `rgba(255, 255, 255, var(--glass-alpha, 0.78))` | `rgba(20, 25, 36, var(--glass-alpha, 0.74))` | 主卡片/面板磨砂层 |
| `--surface-elevated` | `rgba(255, 255, 255, 0.92)` | `rgba(28, 35, 50, 0.88)` | 悬浮层/抽屉/弹窗 |
| `--surface-subtle` | `rgba(15, 23, 42, 0.04)` | `rgba(255, 255, 255, 0.05)` | 指标内嵌槽/进度条底轨 |
| `--border-hairline` | `rgba(15, 23, 42, 0.08)` | `rgba(255, 255, 255, 0.09)` | 1px 结构细线 |
| `--border-specular` | `rgba(255, 255, 255, 0.82)` | `rgba(255, 255, 255, 0.14)` | 玻璃顶缘镜面内高光 |
| `--text-primary` | `#0F172A`（对比度 > 14:1） | `#F1F5F9`（对比度 > 13:1） | 节点名、主数值 |
| `--text-secondary` | `#475569`（对比度 > 6.5:1） | `#94A3B8`（对比度 > 6.2:1） | 次级标签、规格摘要 |
| `--text-muted` | `#64748B`（对比度 > 4.6:1） | `#64748B` / `#7C8CA3`（≥ 4.5:1） | 单位、重置日、辅助说明 |
| `--accent`（4 选 1） | 蓝 `#0071E3` / 绿 `#059669` / 紫 `#6D28D9` / 橙 `#D97706` | 蓝 `#2997FF` / 绿 `#34D399` / 紫 `#A78BFA` / 橙 `#FBBF24` | 主强调色（云端可配） |

### 3.2 告警与三态语义色规范

1. **节点在线状态**：
   - 在线：`#10B981`（浅色）/ `#34D399`（深色）呼吸微脉冲点；
   - 离线：`#94A3B8` 静态灰点 + 节点卡片轻度降饱和度（不改变卡片高度与边框占位）。
2. **三网 / 多线路丢包与延迟（严格区分三态）**：
   - `false` 或字段缺失：**不渲染该线路**，不占图例、不画成 `0`。
   - `null`（本轮探测超时）：显示灰蓝/琥珀虚线标签 **「超时 / Timeout」**（`#64748B` 描边 + 警告小标），**图例不隐藏、曲线在该点断开不连向 `0`**。
   - `0`（有效值，`0ms` / `0.0%`）：正常展示翠绿状态。
   - **丢包率预警阶梯**：
     - `loss === 0`：正常翠绿（`#059669` / `#34D399`）；
     - `0 < loss <= 5%`：轻度波动青灰/淡琥珀（`#0284C7` / `#38BDF8`）；
     - `5% < loss <= 15%`：**中级黄警**（琥珀 `#D97706` / `#FBBF24` + 淡琥珀底胶囊，如 `shandun` `8.4%`）；
     - `loss > 15%`：**高级红警**（珊瑚红 `#DC2626` / `#F87171` + 醒目红底胶囊 + 卡片右上角轻告警标识，如 `dmit` 联通 `34.8%`）。
3. **月度流量使用率预警阶梯**（仅当 `sysConfig.show_tf === true` 且配置了 `traffic_limit` 时渲染）：
   - `< 60%`：主强调色或翡翠绿进度条；
   - `60% ~ 75%`：天蓝过渡；
   - `> 75% ~ 90%`：**琥珀黄警**（进度条变琥珀 + 剩余量高亮提示，如 `搬瓦工` `84.2%`）；
   - `> 90%`：**珊瑚红警**（进度条变红 + 紧迫提醒）。
4. **计算资源（CPU / 内存 / 磁盘）**：`< 70%` 正常强调色/绿，`70% ~ 88%` 琥珀，`> 88%` 珊瑚红。

### 3.3 字体体系、圆角与等宽防抖动策略

- **无衬线正文字体栈**：`-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`（零外链 WebFont 阻塞首屏）。
- **数值等宽字体栈**：`"SF Mono", "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`。
- **防抖动硬性约束**：
  1. 全部动态数字（实时上下行速度、CPU/RAM/Disk 百分比、Load Avg、Ping ms、丢包 %、运行时间）统一强制 `font-variant-numeric: tabular-nums; font-feature-settings: "tnum" 1;`。
  2. 实时网速槽位固定最小宽度（`min-width: 84px; text-align: right; white-space: nowrap;`），百分比槽位固定 `min-width: 48px`。
  3. 节点名称单行截断 `text-overflow: ellipsis` + `title` 悬浮全名（确保 `ace16670367mamx` 等长名称不撑破卡片与表格）。
  4. 状态切换（在线 ↔ 离线、超时 ↔ 恢复）保持完全一致的 DOM 行高与占位尺寸，避免列表重排抖动。
- **圆角与层次**：外层卡片 `16px`（紧凑模式 `12px`）、内嵌指标槽 `10px`、胶囊控件 `999px`、输入框与按钮 `10px`。

---

## 4. 信息架构与响应式布局设计

### 4.1 首页总览（`/#/`）

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ [● 站点标题 (动态)]   [卡片|紧凑|表格]  [☀/☾/Auto]  [中/EN]  [⚙外观] [后台↗] │  ← 粘性液态玻璃顶栏
├─────────────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐   │
│  │ 在线节点      │ │ 全局实时带宽  │ │ 全局累计流量  │ │ 资产概览      │   │  ← Hero 聚合指标带
│  │ 11 / 11      │ │ ↑ 42.8 MB/s  │ │ ↑ 1.12 TB    │ │ (无单价自动  │   │     (stats直出)
│  │ 100% 运行中   │ │ ↓ 118.4 MB/s │ │ ↓ 1.26 TB    │ │  优雅收敛)    │   │
│  └──────────────┘ └──────────────┘ └──────────────┘ └──────────────┘   │
├─────────────────────────────────────────────────────────────────────────┤
│  [轻量 SVG 地区航线拓扑（可开关 showRegionMap）]                         │  ← 零 3D 依赖 SVG
│   (HK · 3台) ─────── (SG · 2台) ─────────────── (US · 6台)              │     点击地区联动筛选
├─────────────────────────────────────────────────────────────────────────┤
│  [地区: 全部(11) | 🇭🇰 HK(3) | 🇸🇬 SG(2) | 🇺🇸 US(6)]  [🔍 搜索] [排序▾] │  ← 筛选/搜索/排序栏
│  (单分组 Default 自动收敛为隐性状态；多分组时自动展开分组 Tab 栏)          │
├─────────────────────────────────────────────────────────────────────────┤
│  视图 1：精致大卡片（桌面 3 列 / 平板 2 列 / 手机 1 列）                  │
│  视图 2：高密度紧凑卡片（桌面 4 列 / 平板 2 列 / 手机 1 列）              │
│  视图 3：专业运维表格（11 台节点一屏横向对比 CPU/RAM/月流量/带宽/三网）   │
├─────────────────────────────────────────────────────────────────────────┤
│  Powered by CF-Server-Monitor (title=version) · 链接官方 GitHub 仓库     │  ← 合规页脚
└─────────────────────────────────────────────────────────────────────────┘
```

#### 三种首页视图职责区分
1. **精致大卡片（`card`，默认）**：展示完整视觉层次——顶部（国旗 + OS 图标 + 节点名 + 状态点 + V4/V6 徽标 + 价格/到期日标签）、中部（CPU/内存/磁盘带进度条微槽 + 实时上下行等宽指标）、月度流量条（含剩余量与重置日）、底部 2 小时三网/多线路延迟与丢包迷你折线 + 数值徽章（仅 `show_three_net_details === true` 且数组非空时展示，高丢包一眼高亮）。
2. **高密度紧凑卡片（`compact`）**：桌面 4 列布局，将 CPU/内存/磁盘浓缩为横向色条，保留实时网速、月度剩余进度与三网关键丢包告警角标，兼顾空间效率与可视化体验。
3. **专业运维表格（`table`）**：适合将 11 台节点一屏横向比对——列含：节点（国旗+OS+名称+V4/V6）、地区、CPU/负载、内存、磁盘、实时带宽（↑/↓）、月度流量进度、三网延迟/丢包摘要、运行时间。支持表头快捷排序与点击整行直达详情页。

#### 关键边界细节处理
- **单分组收敛**：当所有节点仅属于同一个分组（如当前线上全为 `Default`）时，自动隐藏冗余分组 Tab 行，减少垂直空间浪费；后台新增多分组后自动展示分组筛选器。
- **资产概览降级**：当 `sysConfig.show_price === true` 时显示资产卡；若所有节点单价均为未设置（总计 `¥ 0.00` 且无有效定价节点），平滑降级为展示「节点总核数 / 总内存 / 总磁盘算力池概览」或极简提示「未配置节点定价」，避免醒目的 `¥ 0.00` 带来突兀感；支持多币种（`¥` / `$` / `€` 等）分币种汇总。
- **免费与未设置区分**：`price === "0"` 或 `price === "-1"` 展示「免费 / Free」胶囊；`price` 为空字符串则不渲染价格角标。
- **顶部轻量地区拓扑**：基于 `/api/servers` 返回的 `regionStats` 绘制极轻内联 SVG 航线分布图（< 4KB，零 Three.js/ECharts-GL 重包），标出各地区节点数、在线健康色与高丢包提醒徽标；点击任一地区节点直接触发列表地区筛选。

### 4.2 单节点详情页（`/#/server/:id`）

1. **数据源铁律**：
   - 仅调用 `GET /api/server?id=<id>` + `GET /api/history/all?id=<id>&hours=0.167` + `wss /api/ws?subscribe=<id>`；
   - 严禁调用 `/api/servers` 或 `subscribe=all` 后前端过滤。
2. **页面分区**：
   - **顶部面包屑与节点状态头**：返回首页按钮、国旗 + OS 图标 + 节点名 + 在线状态 + V4/V6 可达性（按 `'0'|'1'` 解析）+ `tags` 标签 + 实时 WS 连接状态指示。
   - **硬件与计费信息网格**：CPU 型号/核数、架构、OS、内核版本、进程数、TCP/UDP 连接数、Load Avg、运行时间（由 `boot_time` 计算）、月度已用/限额/计费方式（`traffic_calc_type`）/重置日、价格/计费周期/自动续费（`'0'|'1'`）/到期日。
   - **条件渲染扩展模块**：
     - **磁盘 IO 面板**：仅当 `disk` 对象存在且 6 个字段非全 0 时渲染（读/写速率 `read_bps`/`write_bps`、IOPS `read_iops`/`write_iops`、`await_ms`、`util`%）。
     - **GPU 面板**：仅当 `gpu_info` 解析后为非空数组时渲染（兼容 WS 数组 `[{id,name,info}]` 与 REST JSON 字符串，安全 `try/catch JSON.parse`）。
   - **交互式历史曲线区**：
     - 时间档位严格限定官方 9 档：`0.167`（10 分钟，默认）、`0.5`（30 分钟）、`1`、`6`、`12`、`24`、`48`、`96`、`168`（7 天）。
     - 未登录切换 `hours > 24` 返回 `401` 时，弹出温和内联提示条（「查看 24 小时以上历史需管理员登录」+ 跳转 `/admin#/admin` 按钮），保留当前图表数据，**不触发刷新循环**。
     - 四组图表全部复用单次 `/api/history/all` 响应：
       1. CPU & 内存使用率曲线（含 Swap 辅助读数）；
       2. 实时入站/出站带宽曲线；
       3. 多线路延迟（`ping_ct/cu/cm/bd/node_1~4`）与丢包率（`loss_*`）双子图（线路名动态取自 `/api/config`，`false` 隐藏、`null` 断线并标 Timeout、`0` 正常绘制）；
       4. 条件图表：磁盘 IO 速率/利用率曲线、GPU 利用率曲线。
     - 交互能力：悬停十字准星（Crosshair）精确显示各系列时间戳与等宽数值、图例点击显隐单条曲线、响应式自适应容器宽度。

### 4.3 360px 移动端适配方案

- **断点设计**：Desktop (`>= 1200px`) / Tablet (`768px ~ 1199px`) / Mobile (`<= 767px`，重点校验 `360px` / `375px` / `390px`)。
- **零横向溢出保障**：全局 `overflow-x: clip` + `min-width: 0` 防 Flex/Grid 子项撑宽；顶栏操作按钮在窄屏收纳为紧凑图标 + 抽屉，避免换行遮挡。
- **Hero 指标区**：移动端改为 2×2 紧凑矩阵，保证首屏直接看到在线数、带宽与第一台节点卡片。
- **运维表格移动端**：外层包裹独立横向滚动容器（`-webkit-overflow-scrolling: touch`）并粘性固定首列节点名（`position: sticky; left: 0`），确保整页无横向滚动条且表格依然易读。
- **性能与触控**：移动端将毛玻璃模糊半径从 `22px` 收敛至 `14px` 保障 60fps 滚动流畅；所有筛选胶囊、时间档位按钮触控高度 `>= 36px~40px`。

---

## 5. 云端 `theme_options` 配置面板设计

### 5.1 配置 Schema 与安全默认值

所有字段从首次 `GET /api/config` 的 `theme_options` 读取，对 `{}`、缺失字段或非法类型均做防御性合并与白名单兜底：

```json
{
  "preset": "frosted-glass",
  "defaultView": "card",
  "showRegionMap": true,
  "cardGlassOpacity": 0.78,
  "accentColor": "blue",
  "showSecondaryMetrics": true
}
```

| 字段 | 类型 / 枚举 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `preset` | `'frosted-glass' \| 'swiss-paper' \| 'linear-obsidian' \| 'cyber-hud'` | `'frosted-glass'` | 视觉风格预设（4 套一键切换） |
| `defaultView` | `'card' \| 'compact' \| 'table'` | `'card'` | 首页默认视图模式 |
| `showRegionMap` | `boolean` | `true` | 是否显示顶部轻量 SVG 地区航线拓扑 |
| `cardGlassOpacity` | `number` (`0.45` ~ `0.98`) | `0.78` | 玻璃卡片不透明度（适配后台背景图融合度） |
| `accentColor` | `'blue' \| 'emerald' \| 'violet' \| 'amber'` | `'blue'` | 主强调色预设 |
| `showSecondaryMetrics` | `boolean` | `true` | 卡片是否展示次要指标（TCP/UDP 连接数、Swap、累计流量） |

### 5.2 读写边界与交互状态

- **读取**：完全复用首次 `GET /api/config` 返回的 `theme_options`，不发额外请求；用户本机临时切换视图/预览不覆盖服务端配置，只有点击面板「保存到云端」才发写请求。
- **写入**：仅调用 `POST /api/theme_options`，请求体为 `{ "theme_options": { ... } }`（严格确保非数组纯对象，避免 `400 invalidThemeOptionsFormat`）。
- **权限态区分**：
  - **已登录（`authorization === true` 且持有有效 JWT）**：显示「保存到云端」按钮，携带 `Authorization: Bearer <jwt>`（若启用 Turnstile 同步携带 `X-Turnstile-Verified`），保存成功后即时同步内存配置并 toast 提示。
  - **未登录**：允许自由调节滑块与预设做**当前会话实时预览**，底部温和提示「登录后可将当前外观配置同步至全站访客」并提供直达 `/admin#/admin` 按钮（绝不自建登录框）。

---

## 6. M2 工程架构、数据流与合规防线（14 条红线前置设计）

### 6.1 Vue 3 + Vite 目录规划（对齐官方 `src/frontend` 约定）

```text
src/
├── main.js                     # Vue 3 启动入口，挂载 Hash Router
├── App.vue                     # 全局外观注入（背景图/明暗/预设）、Turnstile 门禁、合规页脚
├── router/index.js             # createWebHashHistory: /#/ 与 /#/server/:id（零 admin 路由）
├── stores/
│   ├── configStore.js          # 单例缓存 GET /api/config、theme_options、i18n、外观态
│   └── serversStore.js         # 首页节点池、stats、regionStats、1 秒节流合并缓冲
├── services/
│   ├── apiBase.js              # 解析 <meta name="apiBase">（支持逗号分隔多站）或同源 origin
│   ├── http.js                 # fetch 封装：JWT、X-Turnstile-Token / X-Turnstile-Verified、401/403 守护
│   ├── api.js                  # 严格仅封装 6 个白名单接口
│   └── wsManager.js            # 多 apiBase 独立 WS 实例、指数退避、visibilitychange 止损、超时弹窗
├── composables/
│   ├── useAppearance.js        # 预设/明暗/背景图/glassOpacity CSS 变量映射
│   ├── useI18n.js              # 中英文双语字典（默认遵守 default_language）
│   └── useVisibilityGuard.js   # 页面切后台关 WS、回前台先补 REST 再重连
├── utils/
│   ├── format.js               # B/s、B、MB、uptime、价格（0/-1 免费）、三态 ping/loss 格式化
│   └── merge.js                # WS 样本增量覆盖合并、disk 全 0 检测、gpu_info 双格式解析
├── views/
│   ├── Dashboard.vue           # 首页总览（Hero + 拓扑 + 筛选 + 三视图）
│   └── ServerDetail.vue        # 单节点详情页（硬件 + 条件 IO/GPU + 9 档历史图表）
└── components/
    ├── TopBar.vue              # 顶部导航与控制栏
    ├── HeroStats.vue           # 聚合统计 Hero 卡片
    ├── RegionTopology.vue      # 轻量内联 SVG 地区航线拓扑
    ├── FilterToolbar.vue       # 分组/地区/搜索/排序栏
    ├── ServerCard.vue          # 精致大卡片（含 2h 三网迷你图）
    ├── ServerCompactCard.vue   # 高密度紧凑卡片
    ├── ServerTable.vue         # 专业运维对比表格
    ├── PingSparkline.vue       # 三态感知轻量 SVG 迷你折线
    ├── HistoryChart.vue        # 详情页轻量交互图表（Canvas/SVG，零巨型全量包）
    ├── ThemeOptionsDrawer.vue  # 云端 theme_options 配置抽屉
    ├── WsTimeoutModal.vue      # frontend_ws_timeout_minutes 到时续连确认框
    ├── TurnstileGate.vue       # 按需加载 Turnstile 验证层
    └── AppFooter.vue           # Powered by CF-Server-Monitor + version title
```

### 6.2 WS 节流、增量合并与可见性止损时序

```text
[页面加载]
  ├─ 1. GET /api/config (全生命周期仅 1 次，写入 configStore 内存缓存)
  │     └─ 若 turnstile_enabled===true 且无缓存凭证 → TurnstileGate 验证 → 缓存 turnstile_verified
  │     └─ 若 is_public===false 且无有效 JWT → 跳转 /admin#/admin
  ├─ 2. 首页: GET /api/servers (仅 1 次) → 记录各 apiBase 对应的 serverIds
  │     └─ 按 apiBase 建立 wss /api/ws?subscribe=all
  │     └─ onopen 立即 send({ type: "subscribe", scope: "all", ids: baseIds })
  └─ 3. 详情页: GET /api/server?id=<id> + GET /api/history/all?id=<id>&hours=0.167
        └─ 建立 wss /api/ws?subscribe=<id> (无需发 ids)

[WS batchUpdate 实时处理]
  onmessage → 解析 updates[].samples[]
           → 读取 raw = sample.data || sample.payload || sample.metrics
           → 写入非响应式内存缓冲 bufferMap.set(serverId, incrementalMerge(prev, raw))
           → 若无活跃定时器 → 启动 1000ms flush 节流阀（每秒最多 1 次批量提交到响应式 Store）

[document.visibilitychange 止损]
  hidden  → 立即主动 close 所有 WS（标记 pausedByVisibility=true，保留屏幕最后状态静态展示）
  visible → 先按当前路由补 1 次 REST（首页补 /api/servers，详情页补 /api/server?id=<id>）
          → 再重新建立对应范围的 WS 连接并重置超时计时器

[WS 异常断线 & 超时]
  异常断开 → 指数退避 1s → 2s → 4s → 8s → 16s → 30s（上限 8 次），达上限提示手动重连
  超时触发 → 若 frontend_ws_timeout_minutes > 0 到时主动断开并弹出 WsTimeoutModal：
            用户点「继续实时监控」→ 重连并重新计时；点「保持静态展示」→ 绝不静默重连
```

### 6.3 4 种鉴权 × Turnstile 组合处理矩阵

| 组合 | `/api/config` 特征 | 页面行为与请求头 | WS 认证方式 | 401 / 403 处理 |
| --- | --- | --- | --- | --- |
| 1. 公开 + Turnstile 关 | `is_public: true`, `turnstile_enabled: false` | 匿名直出，不渲染 Turnstile，不带 Turnstile 头 | 无 token 直连 | 详情页 `hours > 24` 返回 401 仅温和提示登录 |
| 2. 公开 + Turnstile 开 | `is_public: true`, `turnstile_enabled: true` | 首次渲染 Turnstile → `X-Turnstile-Token` → 缓存 `turnstile_verified` 至 `localStorage` → 后续复用 `X-Turnstile-Verified`，刷新不反复弹 | WS 不参与 Turnstile，直连 | 403 清除缓存凭证并重新展示 Turnstile |
| 3. 私有 + Turnstile 关 | `is_public: false`, `turnstile_enabled: false` | 未登录跳转 `/admin#/admin`；已登录带 `Authorization: Bearer <jwt>` | 同域自动带 `cfsm_auth` Cookie；跨域追加 `?token=<jwt>` | 401 清 `jwt_token` 跳转 `/admin#/admin`（加防抖锁杜绝刷新循环） |
| 4. 私有 + Turnstile 开 | `is_public: false`, `turnstile_enabled: true` | 同时带 `Authorization` + `X-Turnstile-Verified` | 同域 Cookie / 跨域 `?token=<jwt>` | 401 仅清 JWT 跳登录；403 仅清 Turnstile 凭证重验，互不干扰、无死循环 |

### 6.4 官方 14 条硬红线（R-01 ~ R-14）前置审查表

| 编号 | 红线要点 | 本方案架构保障 |
| --- | --- | --- |
| R-01 | 仅 6 个白名单接口 | `src/services/api.js` 集中收口 6 接口，禁止零散 `fetch`，无任何 `/admin/api` |
| R-02 | 零 REST 轮询 | `configStore` 内存单例缓存；全工程严禁 `setInterval` 调 REST |
| R-03 | WS 订阅精准隔离 | 首页按 `apiBase` 分组发 `ids`；详情页直连 `?subscribe=<id>` |
| R-04 | 首页三网小图零额外历史请求 | 仅消费 `servers[].ping` / `servers[].loss`；开关关闭或空数组即不渲染 |
| R-05 | 详情页历史复用与合法档位 | 全部曲线复用 `/api/history/all`；仅白名单 9 档，默认 `0.167` |
| R-06 | 可见性止损 + 退避 + 超时确认 | `useVisibilityGuard` + 指数退避 + `WsTimeoutModal` |
| R-07 | 1 秒节流渲染 + 等宽防抖动 | 内存 `Map` 缓冲 1000ms 批量 flush + `tabular-nums` 固定槽位 |
| R-08 | 增量覆盖合并 | `merge.js` 兼容 `data/payload/metrics`，缺失字段保留旧值 |
| R-09 | 三态与特殊类型 | `false` 隐藏、`null` 显示超时不连 0、`0` 正常展示；`disk` 全 0 隐藏；`gpu_info` 双格式解析；`price` `0/-1` 免费；`'0'|'1'` 字符串解析；直用 `stats` |
| R-10 | 后台隔离 | 无自建登录/管理页，统一跳转 `/admin#/admin` |
| R-11 | 产物与静态资源 | 仅 `dist/index.html + dist/assets/` 相对路径；国旗 `/flags/<code>.svg`、OS `/os-icons/<filename>`；合规页脚含 `version` title；资源错误暴露不静默跳转 |
| R-12 | 配置边界 | 不写死标题/背景/深浅色/语言/自定义 head；个性配置仅走 `theme_options` |
| R-13 | 四种鉴权组合 | 矩阵化状态机覆盖全部 4 组，M2 交付前逐组实测留证 |
| R-14 | 双部署与自动构建 | 提供 `build` / `build:static` 脚本 + 符合第 7 节规范的可选 GitHub Actions workflow |

---

## 7. 双部署路线落地方案（不强绑定 GitHub）

主题在 M2 将同时内置两种零冲突构建模式，用户可任选其一上线，后续也可随时切换：

### 路线 A：Cloudflare Pages 纯静态直接部署（推荐 · 无需 GitHub）
1. **构建命令**：`npm run build:static`（读取本地 `.env` 中的 `API_BASE=https://tz.bdzyq.com` 及可选 `TITLE`、`BACKGROUND_IMAGE`、`CSP_API`、`CSP_STATIC`，自动注入 `<meta name="apiBase" ...>` 与 CSP 配置到 `dist/index.html`）。
2. **源站 Worker 一次性配置**：在 `tz.bdzyq.com` 对应 Cloudflare Worker 环境变量添加 `CORS_ALLOWED_ORIGINS`，填入 Pages 最终访问 origin（纯 origin，无末尾 `/`，如 `https://status.example.com`）。
3. **跨域与多 `apiBase` URL 解析口径（M2 强制落地）**：
   - **管理后台入口**：同域部署时保持相对路径 `/admin#/admin`；跨域纯静态部署（配置了 `<meta name="apiBase">`）时**不得**仅跳相对路径（在 Pages 域名下会 404），必须统一解析并拼接主 `apiBase`（即 `${primaryApiBase}/admin#/admin`，同时覆盖顶栏后台按钮、私有站/401 登录跳转、详情页 `>24h` 登录引导与 `theme_options` 面板登录引导）。
   - **多 `apiBase` 单机归属**：当 `<meta name="apiBase" content="url1,url2">` 配置多个后端时，首页聚合阶段为每台节点记录来源映射 `sourceApiBase`（不侵入服务端数据结构，仅存前端运行时映射 `serverSourceMap.set(id, baseUrl)`）。进入单节点详情页（`/#/server/:id`）时，该节点的 `GET /api/server?id=<id>`、`GET /api/history/all?id=<id>&hours=<h>`、`wss /api/ws?subscribe=<id>` 以及其静态图标（`${sourceApiBase}/flags/<code>.svg`、`${sourceApiBase}/os-icons/<filename>`）均严格指向该节点所属 `sourceApiBase`（直链刷新详情页若内存无映射，则按 `apiBase` 列表顺序探活命中所属源站）。
   - **静态图标解析**：同域模式使用 `/flags/<code>.svg` 与 `/os-icons/<filename>`；跨域模式按节点 `sourceApiBase`（首页地区筛选取主 `primaryApiBase`）拼接绝对路径，不将旗帜与 OS 图标打包进主题产物。
4. **上线方式**：通过 Cloudflare Dashboard「Direct Upload」直接拖入 `dist/` 目录，或执行 `npx wrangler pages deploy dist` 一键发布，全程无需 GitHub 账号或公开仓库。

### 路线 B：GitHub 自定义主题 URL / GitHub Pages 自动构建
1. **标准主题构建**：`npm run build` 生成纯相对路径 `dist/index.html` + `dist/assets/`（不硬编码 `apiBase`，同域自动走 `window.location.origin`）。
2. **随仓附带 `.github/workflows/build-dist.yml`**（严格符合官方第 7 节规范）：
   - 触发条件：`push` 到 `main` 或 `workflow_dispatch` 手动触发；
   - 配置 `concurrency` 防止并发推送冲突；
   - 运行时配置（`API_BASE`、`TITLE`、`BACKGROUND_IMAGE`、`CSP_API`、`CSP_STATIC`）全部从 GitHub Secrets 注入，仓库零敏感地址；
   - 将构建产物**追加提交**至 `dist` 分支（`permissions: contents: write`），提交信息完整保留触发本次构建的源码 commit 说明，**严禁 `force push`**。
3. **上线方式**：在 `tz.bdzyq.com` 后台填入自定义主题 URL，或在 GitHub Settings → Pages 选择 `dist` 分支托管。

### 双路线对比

| 维度 | 路线 A · CF Pages 直传 | 路线 B · GitHub + Actions `dist` |
| --- | --- | --- |
| 是否依赖 GitHub | **否（完全解耦）** | 是 |
| 与 `tz.bdzyq.com` 同域体验 | 独立域名（需配 `CORS_ALLOWED_ORIGINS`） | 若走后台「自定义主题 URL」可保持 `tz.bdzyq.com` 原域名同域免 CORS |
| 静态资源（`/flags/`、`/os-icons/`） | 按节点 `sourceApiBase` 拼前缀跨域读取 | 同域相对路径直接命中默认皮肤资源 |
| 管理后台入口 | 拼接主 `apiBase`（`${primaryApiBase}/admin#/admin`）防 Pages 404 | 同域相对路径 `/admin#/admin` |
| 推荐适用场景 | 快速隐私部署、不公开主题源码 | 沿用当前 `LuminaPlus` 同款后台加载方式、保持原访问域名不变 |

---

## 8. 待用户拍板确认事项（进入 M2 前）

请结合可交互离线原型 [`docs/prototype/index.html`](prototype/index.html) 体验后，确认以下 3 项：

1. **默认出厂风格预设**：是否确认以 **`frosted-glass`（Apple 液态毛玻璃，默认跟随系统/浅色纯净双模）** 为主推默认，并同步保留 `swiss-paper` 与 `linear-obsidian` 在面板中一键切换？
2. **首期上线部署路线**：优先走 **路线 A（Cloudflare Pages 纯静态直传）** 还是 **路线 B（GitHub `dist` 分支 + 后台自定义主题 URL，保持 `tz.bdzyq.com` 原域名）**？（注：M2 代码本身会同时完整支持两条路线。）
3. **细节偏好微调**：卡片默认密度、三网迷你图高度、以及「资产单价为空时的降级展示形式（显示算力池概览 vs 隐藏资产卡）」是否满意或需调整？
