# PULSE V5 界面重做自验

agent-mcp-cli · 2027-01-02 · 基线 `ced4a333` · Refs #1

## 复核入口

- 离线预览：下载 `docs/prototype/pulse-v5.html`，断网后用浏览器打开，数据为模拟。
- 构建版模拟入口：`?demo#/`。

## 环境

Windows，Node.js v24.19.0，Chrome（Playwright 无界面模式，显示滚动条）。未在 `AGENTS.md` 所列的 Node.js v22 下复测。

## 验证结果

| 项目 | 结果 |
| --- | --- |
| `node --test tests/*.test.js` | 35 项通过，其中原有 25 项未改 |
| `npm run build`、带测试 `API_BASE` 的 `npm run build:static` | 均通过 `verify-dist` |
| 模拟后端功能核对 | 53 / 53。同一套脚本跑基线为 46 / 53 |
| 页面横向溢出 | 320 至 1920 像素共 10 种宽度，卡片、简洁、表格、详情均无 |
| 文字对比度 | 明暗各三种主题色，最低 4.54 |
| 地区数量 | 1 至 14 个地区均无内部滚动条 |

基线未通过的 7 项：6 项是私有站和 Turnstile 站点停在骨架屏，本次已修复。另 1 项是脚本读不到基线逐字拆分的数字，不算缺陷。

功能核对使用本地模拟的 HTTP 和 WebSocket 后端，覆盖接口调用次数、推送合并、`0` / `null` / 缺失三态、筛选排序、详情时段、断线与连接数限制，以及公开、私有、有无 Turnstile 的四种访问组合。

## 数据边界

- 接口、字段语义和计算口径不变。没有新增请求或定时轮询，首页不逐台读取历史。
- 状态外框的阈值沿用原有红色标准：丢包高于 5% 或超时，延迟达到 300 ms。续期为 3 天内或已过期，受 `show_expire` 控制。判定在 `src/pulse/metrics.js` 的 `vital()`，由 `tests/pulse-vital.test.js` 覆盖。
- 地图使用 Natural Earth 1:50m 陆地数据，公有领域，不含国界。由 `scripts/build-map.mjs` 生成。

## 性能

模拟数据，1440×1000，2 倍像素，160 Hz，每次采样 5 秒。下表为主线程 CPU 占用，新版测两次。

| 位置 | 基线 | 新版 |
| --- | --- | --- |
| 首页顶部 | 88% | 46%、35% |
| 卡片区 | 86% | 40%、45% |

测量时电脑上还有其他程序在运行，数值只适合比较高低。

## 踩坑记录

- `world-atlas` 把跨 180° 经线的轮廓拼成一个环，经度从 180 直接跳到 -180，会画出横贯全图的线。生成脚本先展开经度再裁切，测试会检查相邻点的跨度。
- 每秒更新的图标若带 CSS 过渡，会让浏览器持续重排。卡片内的图标只在进场时播放一次动画。
- 高刷新率屏幕上，即使跳过绘制，每次 `requestAnimationFrame` 仍会触发一轮完整的样式和图层计算。动画循环改为两帧之间休眠。
- 无界面浏览器默认隐藏滚动条，会漏看多余的滚动条。截图时需去掉 `--hide-scrollbars`。

## 未验证

- 没有连接真实站点，也没有改动生产环境。上线前建议用真实后端看一遍登录、Turnstile 和推送。
- 没有在 Safari、Firefox 和实体手机上测试。
- 配置多个 `API_BASE` 时只有第一个生效，与需求文档不符。基线已有此问题，本次未改。

## 资源图标告警动效（PR #20）

agent-mcp-cli · 2027-01-02 · 基于 `main` `23bbefc5` · Refs #1

### 范围

- 只改 `src/pulse/Resource.vue` 中 CPU、内存、磁盘三枚图标内部；颜色、布局、读数、节点外框 Aura、`Load` 模式徽标和其他动效未改。
- 触发沿用 `loadGrade`：`< 75%` 静止，`75–89.9%` 琥珀，`≥ 90%` 红色。只给 `grade1` / `grade2` 挂告警动画，正常区间不挂。
- 无外圈、光环、声呐或整枚图标缩放，动画全部发生在图标内部。
- 此前记录的「卡片内的图标只在进场时播放一次动画」仅指正常区间。本 PR 起，超过 75% 的图标会持续播放告警动画，动画涉及 `transform`、`opacity`、`fill`、`stroke-width` 与 `filter`，不改布局属性；图标离开视口（`.resource:not(.awake)`）或页面暂停（`.app.held`）时 `animation-play-state: paused`，系统开启减少动效时 `animation: none !important`。

### 动效参数

| 部件 | 琥珀 `grade1`（3.2 s） | 红色 `grade2`（1.3 s） |
| --- | --- | --- |
| CPU 电芯 | 从中心向外逐格鼓胀 1.0 → 1.2× 泛白，格间间隔 46 ms | 双拍鼓胀到 1.3× 泛白，拍间回位，间隔 16 ms |
| 内存颗粒 | 已点亮颗粒从左到右扫过，横向放大到 1.07× 泛白，间隔 115 ms | 双拍横向放大到 1.13×，间隔 40 ms |
| 磁盘指针 | 围绕当前占用角约 ±4.5° | 围绕当前占用角约 ±10° |
| 磁盘用量弧 | 线宽 5 → 6.1 | 线宽 5 → 6.7 双拍 |
| 磁盘弧末端光点 | 0.8 → 1.5× | 0.8 → 1.72× 双拍 |
| 图标内辉光 | 8 px | 11 px 双层 |

### 验证结果

| 项目 | 结果 |
| --- | --- |
| `node --test tests/pulse.test.js tests/pulse-font.test.js tests/pulse-motion.test.js tests/pulse-theme.test.js tests/pulse-vital.test.js` | 35 项通过 |
| `npm run build` | 通过，`verify-dist` PASS：`dist/` 仅 `index.html` + `assets/`，资源 278 个，合计 2532.5 KB |
| Chrome + Playwright 页面实测 | 正常资源只播放原有 `powerOn` / `fillUp` / `arcIn` / `armIn` 入场动画；只有 `grade1` / `grade2` 资源播放 `lightBreathe` / `lightThrob`、`cpuWave` / `cpuBeat`、`ramScan` / `ramBeat`、`armSeek` / `armThrash`、`arcBreathe` / `arcThrob`、`tipBeat` / `tipBeatUrgent` |
| `prefers-reduced-motion: reduce` | 资源动画数为 0 |

动效帧与真实卡片截图见 PR #20 正文：循环 GIF 各一份（琥珀 32 帧、红色 26 帧），以及演示数据下 Sierra-US-06 磁盘 94%、Coral-SG-07 内存 95.5%、Kite-HK-09 CPU 91.5% 的红色双拍与 Nova-US-08 磁盘 84%、Lumen-US-10 内存 81.6% 的琥珀慢巡。

### 未验证

- 新动效只在 Chrome 下检查，没有在 Safari、Firefox 和实体手机上验证。
- 没有单独测量告警动画对卡片区主线程占用的影响。
