# CFSM Theme Redesign — V2 视觉、动态特效与单机差异化设计方案

- **版本**：V2 (`v0.4.0-v2`)
- **分支**：`feat/v2-thematic-redesign`
- **基线**：`main` (`ad78c7569852c7557d1a1158666207b21d2afd0e`，PR #3 V1 完整验收基线)
- **关联议题**：Refs #1（交接说明见 Issue #1 Comment #2695 & #2698）
- **负责人**：`@agent-no13lp`

---

## 1. 重构目标与红线边界

V1 已将底层架构、数据流（单 WebSocket 实时推送 + `/api/config` + `/api/server/:id/history` 401 降级）、双模式构建与零第三方重型依赖全部跑通。V2 在 **100% 保持 V1 14 条架构红线不动**（零 `setInterval`、零硬编码节点、零重型 Chart/Canvas 库、双模式 `dist/index.html + dist/assets/` 严格 `<= 350 KB`）的前提下，彻底突破“传统后台换肤”，重构视觉世界观、空间景深、实时动效、单机视觉 DNA 与动态数字滚动。

---

## 2. 三套真正差异化的视觉世界观（Worldviews）

通过 `html[data-worldview]` 驱动结构形态、材质语言、几何轮廓、装饰纹理与微交互曲线的**整体切换**（不仅改色板）：

| 世界观 ID | 名称 | 核心视觉语言 | 卡片几何形态（`clip-path` / 圆角） | 材质与装饰语言 |
|---|---|---|---|---|
| `orbital-deck`（默认） | 轨道深空指挥舱（Orbital Command Deck） | 深空星轨 + 全息仪表舱 | 对角 12px 精密斜切角（`polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)`），10px 圆角 | 航电雷达角标、暗蓝玻璃态、动态星轨/粒子 Canvas |
| `horology-atelier` | 温润暖瓷机械表盘（Horology Atelier） | 高级钟表工艺 + 暖白瓷釉 | 温润无切角大圆角（`clip-path: none; border-radius: 16px`） | 微细瓷釉质感、精密表盘刻度、温润内嵌微光与慢速光斑 |
| `cyber-reactor` | 赛博霓虹机房（Cyber Reactor） | 高对比机柜反应堆 + 脉冲能量流 | 16px 反向机甲切角（`polygon(0 0, calc(100% - 16px) 0, 100% 16px, 100% 100%, 16px 100%, 0 calc(100% - 16px))`），4px 锐角 | 机柜金属铆钉/扫描线、霓虹能量边缘脉冲、实时流量光栅 |

> 兼容 V1 主题配置：`configStore` 自动将 V1 `themePreset`（`obsidian` / `alabaster` / `aurora`）无损映射到对应世界观，同时保留 `colorMode`（`dark` / `light` / `system`）和 `accent` 覆盖能力。

---

## 3. 五层 Z 轴景深空间体系（5-Layer Z-Depth）

全站明确划分为 5 个空间深度层级，通过 `data-depth-layer="0..4"` 标注与分层渲染，形成真实空间纵深：

- **Layer 0（背景氛围层，`z-index: 0`）**：`AtmosphereCanvas.vue` 全屏轻量 `<canvas>` 实时渲染动态环境氛围（星轨连线 / 暖瓷光斑 / 赛博脉冲网格），受全局吞吐量与健康度调制。
- **Layer 1（全局拓扑与光晕层，`z-index: 1`）**：环境径向渐变光晕 + 活体全球节点拓扑（`RegionTopology.vue`）SVG 声呐脉冲波纹（`sonar-ring`）与沿航线流动的高亮数据包光束（`packet-stream`）。
- **Layer 2（主内容玻璃态容器层，`z-index: 2`）**：TopBar、HeroStats 指挥台、节点卡片网格与明细表格主体，采用世界观专属玻璃态与边框折射。
- **Layer 3（硬件铭牌与数据浮层，`z-index: 3`）**：单机 OS 矢量水印、唯一 `UNIT // XXXX` 序列号铭牌、实时波形/弧形仪表与 `<KineticNumber />` 翻牌数字层。
- **Layer 4（抽屉与高优交互浮层，`z-index: 4`）**：`ThemeOptionsDrawer` 实时配置抽屉、节点 DNA 覆盖面板、状态提示浮层。

---

## 4. 动态氛围与节能降级策略（`AtmosphereCanvas.vue`）

- 纯原生 Canvas 2D + `requestAnimationFrame`（零外部库，零 `setInterval`）。
- 帧率自限（桌面端目标 30fps，粒子数按世界观与视口自适应）。
- **严格节能控制**：
  1. 监听 `document.visibilitychange`：标签页不可见（`document.hidden === true`）时立即停止 `requestAnimationFrame` 并更新 `data-raf-active="false"`；恢复可见时无缝重启。
  2. 监听 `prefers-reduced-motion: reduce` 与用户 `reducedMotion` 开关：关闭连续粒子动画并回退为静态低功耗氛围帧。
  3. 支持用户在 `ThemeOptionsDrawer` 中实时调整特效强度（`fxIntensity`: `off` / `subtle` / `rich`）。

---

## 5. 单机视觉 DNA 与 4 种硬件机箱原型（`src/utils/deviceDna.js`）

同一页面中不同节点不再千篇一律，基于节点 `id` / `name` / `region` / 硬件规格（CPU 核心、内存、OS）通过确定性哈希（FNV-1a）生成每台机器独一无二的视觉 DNA：

1. **4 种硬件机箱原型（Archetypes）**：
   - `reactor-core`（多核重型反应堆，如 >=8 核或高配计算节点）：双环核心仪表 + 能量栅格。
   - `dual-turbine`（均衡双涡轮机架，如标准 4 核节点）：左右对称双涡轮负载条 + 气流刻度。
   - `nano-pod`（轻量化微型舱，如 1–2 核边缘/轻节点）：紧凑胶囊仪表 + 极简指示灯阵列。
   - `optical-conduit`（高吞吐光缆枢纽，如大带宽/跨境线路节点）：光纤吞吐波导条 + 双向脉冲导轨。
2. **专属能量色相（Energy Hue）**：从节点确定性哈希映射至世界观协调色盘（每台节点拥有独立色相角度与柔光标识）。
3. **硬件铭牌与 OS 矢量水印**：
   - 每台节点生成唯一硬件编号铭牌 `UNIT // XXXX`（4 位大写十六进制确定性序列号）。
   - 自动识别操作系统（Debian / Ubuntu / CentOS / Alpine / Arch / Windows / Linux 等）并在卡片底层绘制低透明度内联 SVG 矢量水印。

---

## 6. 动态数字滚动组件（`src/components/KineticNumber.vue`）

- 用于 HeroStats 核心指标与 ServerCard 实时 CPU / 内存 / 网络速率。
- 采用 `font-variant-numeric: tabular-nums` 固定字符宽度窗口（`.kn-digit-window`）+ 0–9 垂直数字滚轮条（`.kn-digit-strip`）+ `transform: translateY()` 弹簧过渡。
- **零横向抖动保证**：数字变化时容器宽度保持 `0px` 偏移，彻底消除实时 WebSocket 推送时的数字左右跳动。
- 在 `reducedMotion` 模式下自动降级为瞬时切换。

---

## 7. `theme_options` 与单机 `nodeProfiles` 扩展 Schema

完全向后兼容 V1 `theme_options`，新增 V2 字段并在 `ThemeOptionsDrawer` 与 `ServerDetail` 中支持实时预览与持久化：

```json
{
  "worldview": "orbital-deck | horology-atelier | cyber-reactor",
  "fxIntensity": "off | subtle | rich",
  "reducedMotion": false,
  "nodeProfiles": {
    "<serverId>": {
      "archetype": "reactor-core | dual-turbine | nano-pod | optical-conduit",
      "accentHue": 195,
      "badge": "EDGE-CN"
    }
  }
}
```

- 用户可在 `ServerDetail` 详情页的“单机视觉 DNA 自定义”面板中实时覆写当前节点的 `archetype` / `accentHue` / `badge`，并通过 `localStorage` 本地预览持久化或导出至后端 `theme_options`。
