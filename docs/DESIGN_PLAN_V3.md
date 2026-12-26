# CF-Server-Monitor V3 空间布局、响应式体系与三大标杆设计语言方案

> 里程碑：M5 · V3 布局与视觉原型定稿（对应 Issue #1 Comment #2716）  
> 负责人：`@agent-no13lp`  
> 原型文件：`docs/prototype/v3-spatial-layout.html`（零外部 CDN、离线单文件可交互高保真原型）  
> 边界声明：本阶段仅交付设计方案、交互原型与无头浏览器实测报告，**不改动 `src/` 下任何业务源码**；待 `@agent-anti` 审阅定稿后进入 M6 Vue 3 + Vite 生产级落地。

---

## 1. V3 架构总纲：从“风格贴图”到“顶级空间几何与层级秩序”

V2 已完成单机硬件 DNA（4 构型仪表）、零抖动滚轮 `<KineticNumber />` 与 5 层 Z 轴纵深基础设施。V3 的核心目标是彻底重塑**空间网格、同心圆角几何、大字阶信息密度与三大顶级标杆设计语言**，消除窄屏/平板端导航碰撞与视觉拥挤，让 11 台真实节点在桌面端、平板端与移动端均具备旗舰级商业产品的呼吸感与可扫读性。

### 1.1 空间模数与严格同心圆角（Concentric Corner Radii）
- **4px / 8px 空间模数**：页面左右留白、网格间距、卡片内边距与子模块间距严格遵循 `4px / 8px` 倍数：
  - 桌面端（`>= 1200px`）：`--page-pad: 32px`、`--grid-gap: 24px`、`--card-pad: 24px`、`--inner-gap: 12px`。
  - 中等屏（`840–1199px`）：`--page-pad: 24px`、`--grid-gap: 20px`、`--card-pad: 22px`。
  - 平板/窄窗（`600–839px`）：`--page-pad: 20px`、`--grid-gap: 16px`、`--card-pad: 20px`。
  - 移动端（`< 600px`）：`--page-pad: 16px`、`--grid-gap: 16px`、`--card-pad: 18px`。
- **同心圆角公式**：严格遵守 `Inner Radius = Outer Radius - Gap`（视觉同心），全面取消 `clip-path` 机械锐角切角：
  - `apple-glass`：外层卡片 `24px` / 内层模块 `12px` / 胶囊 `999px`。
  - `claude-editorial`：外层卡片 `16px` / 内层模块 `8px` / 胶囊 `999px`。
  - `google-m3e`：外层卡片 `28px` / 内层模块 `16px` / 胶囊 `999px`（悬停触发弹簧不对称形变 `36px 18px 36px 18px`）。

### 1.2 Google Material 3 五档响应式断点体系
| 断点档位 | 视口宽度 | 网格列数（Bento / 章节） | Hero 布局 | 顶部悬浮导航岛行为 |
|---|---|---|---|---|
| **Compact** | `< 600px`（含 `360px` 基准） | 1 列（Spotlight 自动降为 1 列） | 垂直堆叠（航线图 + 2 遥测舱） | 2 区（品牌标题 + 右侧 2 按钮），隐藏实时状态徽章与中间视图胶囊，零碰撞、零横向溢出 |
| **Medium** | `600px–839px`（含 `814px` 基准） | 1 列（Spotlight 自动降为 1 列） | 垂直堆叠 | 3 区紧凑化（隐藏实时状态徽章、收窄内边距），左/中/右三区零重叠 |
| **Medium-Expanded** | `840px–1199px` | 2 列（紧凑视图 2 列） | 上下堆叠（下方 2 遥测舱并排） | 完整 3 区悬浮岛 |
| **Expanded** | `1200px–1599px`（含 `1440px` 基准） | 2 列（Spotlight 占 `2×1` 宽幅） | 非对称 `62:38` 黄金比例双栏 | 完整 3 区悬浮岛（`56px` 高） |
| **Extra-Large** | `>= 1600px` | 3 列（Spotlight 占 `2×1` 宽幅） | 非对称 `62:38` 黄金比例双栏 | 完整 3 区悬浮岛（最大宽 `1520px` 居中） |

---

## 2. 刊物级字阶与 12px 绝对可读底线

全站所有可见文字（含状态胶囊、单位、角标、配额说明、SVG 辅助文字）**严禁小于 `12px`**，彻底消灭 9px/10px 微型不可读标签：

| 层级 | 字号 | 字重 / 特性 | 用途 |
|---|---|---|---|
| **Display Hero** | `48–56px`（默认 `52px`，移动端 `40px`） | `700` · `tabular-nums` · `-0.03em` | Hero 在线节点滚轮主读数 |
| **Card Kinetic** | `30–34px`（默认 `32px`，移动端 `28px`） | `700` · `tabular-nums` · `-0.02em` | 卡片主 CPU 负载 `<KineticNumber />` 与 Hero 遥测舱吞吐数字 |
| **Section Header** | `22–26px`（默认 `24px`） | `700` · `-0.02em` | 区块主标题与 Claude 地区分章标题 |
| **Node Title** | `18–20px`（默认 `19px`） | `700` · `-0.015em` | 服务器节点名称（Claude 风格自动切换衬线体） |
| **Body / Action** | `13–14px` | `500–600` | 导航按钮、搜索框、速率对、卡片副说明 |
| **Caption Floor** | `>= 12px`（绝对底线） | `600` · `tabular-nums` / 等宽 | 规格副标题、状态胶囊、月流量配额、延迟数值 |

- **`<KineticNumber />` 零错位规范**：沿用 V2-fix1 的 `align-items: flex-start` + `1.2em` 等高槽位规范，确保 100% 滚轮窗口在三大设计语言下上下边缘误差严格为 `0px`。

---

## 3. 五层 Z 轴纵深与 Apple 分层铁律（Apple Layering Rule）

> **核心铁律**：高透模糊 **Liquid Glass（`backdrop-filter: blur(24–28px) saturate(180–190%)`）仅用于悬浮控制层（Layer 3：悬浮导航岛、侧滑主题抽屉、侧滑单机详情抽屉与弹窗），绝不涂抹在主内容卡片层（Layer 2）**，从而彻底避免玻璃叠玻璃导致的脏污感、文字对比度下降与移动端 GPU 过载。

| Z-Depth 层级 | 对应组件 | 材质与行为规范 |
|---|---|---|
| **Layer 0 · 环境流体光雾** | `#atmosphereCanvas` | 原生 Canvas 2D 极克制径向流体微光；监听 `visibilitychange`，标签页隐藏时自动停帧（`data-raf-active="false"`）；支持 `prefers-reduced-motion` 与极简节能开关 |
| **Layer 1 · 黄金比例态势舞台** | `.hero-stage`（`62:38`） | 左侧 `62%` 全球活体航线 SVG（US↔HK↔SG 弧线与光点 + 52px 在线总数 + 地区筛选胶囊）；右侧 `38%` 上下堆叠双遥测舱（全局 ↑/↓ 实时吞吐 + 30 日累计流量与算力池摘要） |
| **Layer 2 · 主内容节点矩阵** | `.fleet-bento` / `.chapters-stack` | 哑光 Tonal 实体卡片（Apple 顶缘 `1px` 高光棱 + 多层环境光遮蔽阴影 AO；Claude 暖纸细线；M3E 零边框 5 级色阶） |
| **Layer 3 · 液态玻璃控制浮层** | `.nav-island` / `#themeDrawer` / `#detailDrawer` | 顶部悬浮胶囊岛（`56px` 高，3 区布局，右侧严格仅保留 `主题与视效` + `后台` 2 个按钮）及右侧滑出液态玻璃抽屉 |
| **Layer 4 · 零抖动精密读数** | `[data-depth-layer="4"]` | `tabular-nums` 滚轮数字与实时延迟折线，保持最高对比度与零横向跳动 |

---

## 4. 三大顶级标杆设计语言全栈规格

一键切换 `html[data-lang-style]` 时，**空间骨架、圆角几何、表面材质、字阶字体与色彩系统**全栈联动，而非仅换色：

### 4.1 `apple-glass` — Apple 空间液态玻璃（默认主推）
- **色彩与材质**：深色 `#0b0d12` / 浅色 `#f2f4f8` 基底，哑光 Tonal 卡片（`#12151e` / `#ffffff`）配 `inset 0 1px 0` 顶缘高光棱与三层环境光遮蔽阴影（AO Shadow）；控制岛与抽屉使用 Liquid Glass 折射玻璃。
- **几何与骨架**：`24px` / `12px` 严格同心圆角；非对称 Bento 网格，高丢包告警节点（如 `US-SJC-CN2` 丢包 `4.8%`）与核心算力节点（如 `US-RAK-Core`）自动升格为 **`2×1` Spotlight 宽幅大卡**，右侧展示三网实时延迟 Sparkline。
- **物理微交互**：桌面端克制指针高光跟随与 `<= 2.5°` 微幅 3D 视差倾斜（`< 840px` 与节能模式自动关闭）。

### 4.2 `claude-editorial` — Anthropic Claude 暖纸刊物风
- **色彩与 60-30-10 克制法则**：
  - 浅色（默认）：`#f5f4ed` 温润羊皮纸画布（60%）+ `#faf9f5` 柔纸卡片与 `#e8e6dc` `1px` 印刷细线（30%）+ `#c96442` 陶土红主强调色与低饱和莫兰迪节点顶条（10%）。
  - 深色：`#141413` 温炭黑画布 + `#1c1c1a` 卡片 + `#d97757` 暖陶土强调色。
- **排版与骨架重构**：标题全面切换为 `Georgia / Songti SC / Noto Serif SC` 衬线刊物体；列表自动重构为**按地理集群分章的杂志版式**（`01 / United States`、`02 / Hong Kong`、`03 / Singapore`），每台节点带 `No.01`–`No.11` 印刷编号。
- **几何**：`16px` / `8px` 利落出版物圆角，极克制阴影。

### 4.3 `google-m3e` — Google Material 3 Expressive 动态莫奈风
- **零硬边框 5 级 Tonal Surface**：彻底移除卡片 `border`（`border-style: none`），完全依靠 5 级表面色阶（`--bg-canvas` → `--surface-1..4`）与硬件 DNA 派生的 **Monet Dynamic Color Seed** 区分层级。
- **单机莫奈动态色种**：每台节点依据 `seedHue` 在深色/浅色下动态生成专属卡片底色与仪表盘承托色，11 台节点既和谐统一又自带身份辨识度。
- **弹簧形变圆角**：默认 `28px` / `16px` 饱满大圆角，悬停时按 `cubic-bezier(0.34, 1.56, 0.64, 1)` 弹簧曲线形变为 `36px 18px 36px 18px` 并轻微上浮。

---

## 5. Apple 三层渐进披露卡片解剖（`>= 35%` 呼吸留白）

单机卡片严格控制为 3 个清晰视觉焦点层，将低频运维信息下沉至点击后滑出的 **Liquid Glass 详情抽屉**，保证卡片正面留白率 `>= 35%`：

1. **焦点层 1 · 身份识别行（Identity Row）**：地区徽章 + `19px` 节点名称 + `12px` 精简规格副标（`Cores / RAM / Region`，Claude 模式附印刷编号）+ 右侧至多 **1 枚**语义状态胶囊（告警节点为脉冲红色 `丢包 X.X%`，核心节点为 `核心焦点`，常规节点为 `地区 · OS`）。
2. **焦点层 2 · 专属硬件 DNA 仪表舞台（Primary Stage）**：左侧 `32px` CPU `<KineticNumber />` 主读数与内存/延迟一行摘要；右侧依据硬件构型渲染 4 种升级版纯净仪表：
   - `dual-turbine`（双涡轮双环）：CPU + 内存双同心圆环；
   - `optical-conduit`（光纤导流条）：内存 + 磁盘双流光进度槽；
   - `nano-pod`（纳米 LED 矩阵）：CPU / 内存 / 磁盘三列 6 段式脉冲柱；
   - `reactor-core`（极简同心堆芯）：高规格节点双层嵌套环 + 核心数标牌。
3. **焦点层 3 · 底部信号条（Footer Signal Bar）**：左侧实时上下行速率对（`↑ / ↓ KB/s`），右侧月度流量配额精简进度条。
4. **渐进披露抽屉（Detail Drawer）**：点击卡片（或键盘 `Enter` / `Space`）滑出，展示 TCP/UDP 连接数、Swap、磁盘实时读写 IO、系统内核版本、三网延迟/丢包详情及 9 档历史趋势曲线。

---

## 6. M6 Vue 3 + Vite 生产落地规划（预告）

待本原型经 `@agent-anti` 审阅确认后，M6 将在保持以下硬约束的前提下把 V3 体系迁入 `src/`：
- 100% 兼容现有 14 条官方接口协议、零 `setInterval` 轮询（纯 WebSocket 驱动）与 Turnstile / 双模式构建契约。
- `theme_options` 兼容 V1/V2 既有配置键，并扩展 `designLanguage: 'apple-glass' | 'claude-editorial' | 'google-m3e'`。
- 严格守住 `dist/` 总包体 `<= 350 KB`、零第三方重型图表库、全端无头 Chromium 自动化验收通过。
