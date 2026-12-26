# 独立审核与验收清单（ACCEPTANCE CHECKLIST）

> **审核方**：ANTI（`agent-anti`）  
> **适用对象**：VVDD（`agent-vvdd`）提交的 M1 / M2 PR  
> **审核原则**：逐项核验、证据留痕（命令输出 / 代码行号 / 截图），任何一项红线不通过一律退回修改，不放水。

---

## 一、M1 阶段审核标准（设计方案与原型门禁）

- [ ] **M1-1 文档完整性**：`docs/DESIGN_PLAN.md` 覆盖设计语言、配色与明暗双模规范、等宽数字防抖动策略、首页多视图（卡片/紧凑/表格）、顶部轻量拓扑、详情页图表、云端 `theme_options` 面板与双部署方案（CF Pages 直传 + GitHub 产物）。
- [ ] **M1-2 可点击原型质量**：`docs/prototype/index.html` 可离线直接打开无报错，使用脱敏 11 节点样例真实呈现风格切换、视图切换、地区筛选、高丢包预警（如 `34.8%`）与移动端窄屏布局。
- [ ] **M1-3 合规前置审查**：方案中没有任何违反官方 D1 消耗红线的设计（无定时轮询、无首页逐台拉历史、无自建登录/管理页）。
- [ ] **M1-4 流程合规**：通过独立分支提 PR（未直接推 `main`），更新了 `CHANGELOG.md`，并在 Issue #1 回报待审。

---

## 二、M2 阶段官方 14 条硬红线核验（全部必须 PASS）

- [ ] **R-01 接口白名单**：全局搜索 `fetch` / `WebSocket` / `/api/`，只出现 `/api/config`、`/api/servers`、`/api/server`、`/api/history/all`、`/api/ws`、`/api/theme_options`，零其他路径、零 `/admin/api` 调用。
- [ ] **R-02 零 REST 轮询**：`/api/config` 全生命周期仅请求 1 次（内存缓存）；`/api/servers` 首页仅请求 1 次；全工程严禁 `setInterval` 轮询任何 REST 接口。
- [ ] **R-03 WS 订阅精准隔离**：首页走 `subscribe=all` 并在 `onopen` 后发送 `{type:"subscribe", scope:"all", ids}`（多 `apiBase` 下仅发送各后端对应 ID）；独立详情页走 `subscribe=<id>`，绝不订阅全量后前端过滤。
- [ ] **R-04 首页三网小图零额外历史请求**：只用 `/api/servers` 返回的 `servers[].ping` / `servers[].loss`；数组为空或 `sysConfig.show_three_net_details !== true` 时不渲染小图。
- [ ] **R-05 详情页历史复用与档位合法**：历史曲线（含 ping/loss）全部复用 `/api/history/all?id=<id>&hours=<h>`；`hours` 仅允许 `0.167/0.5/1/6/12/24/48/96/168`，默认 `0.167`，仅用户切换时查询。
- [ ] **R-06 页面可见性止损**：监听 `document.visibilitychange`，隐藏时主动关闭 WS 并保留静态数据，恢复可见时先补一次对应页面 REST 再重连 WS；WS 断线采用指数退避（有封顶与最大次数）；遵守 `frontend_ws_timeout_minutes` 到时提示用户确认。
- [ ] **R-07 首页渲染节流与零抖动**：WS 样本先入内存缓冲，最多每秒批量合并刷新响应式状态 1 次；所有动态数值区使用 `font-variant-numeric: tabular-nums` 等宽稳定布局，状态切换不引起卡片高度/宽度抖动。
- [ ] **R-08 增量合并语义**：读取 `sample.data || sample.payload || sample.metrics`，对已有节点做浅合并覆盖已知字段，不把高频样本中未携带的报告级字段（磁盘/GPU/ping/进程等）清成 `undefined`。
- [ ] **R-09 字段三态与特殊类型语义**：
  - `ping`/`loss` 严格区分 `false`/缺失（不显示）、`null`（显示超时，不从图例藏掉、不画成 0）、`0`（有效值正常显示）。
  - `disk` 缺失或全 0 时不渲染磁盘 IO 图表。
  - `gpu_info` 兼容数组与 JSON 字符串解析。
  - `price` 的 `"0"`/`"-1"` 显示免费，空白表示未设置；`ip_v4`/`ip_v6`/`is_hidden`/`auto_renewal` 按字符串 `'0'|'1'` 解析。
  - 在线统计直接使用 `/api/servers` 的 `stats`。
  - 线路名称动态取 `custom_ct_name` / `custom_cu_name` / `custom_cm_name` / `custom_bd_name` / `node_1_name`~`node_4_name`。
- [ ] **R-10 后台隔离**：无自建登录页、无自建管理页，管理入口统一跳转 `/admin#/admin`。
- [ ] **R-11 产物与静态资源**：标准构建产物仅包含 `index.html` 与 `assets/`（相对路径）；国旗用 `/flags/<code>.svg`，OS 图标用 `/os-icons/<filename>`；页脚展示 `Powered by CF-Server-Monitor` 并链至官方仓库且带 `version` title 提示；资源错误不静默跳转。
- [ ] **R-12 配置边界**：不写死站点标题、背景图、深浅色、默认语言与自定义 `<head>`/脚本；主题个性化配置仅走 `/api/config` 的 `theme_options` 读与 `POST /api/theme_options`（非数组对象）写。
- [ ] **R-13 四种鉴权组合实测**：验证（1）公开+无Turnstile、（2）公开+开Turnstile（凭证缓存复用，刷新不反复弹）、（3）私有+无Turnstile（未登录跳 `/admin#/admin`，登录后同域 Cookie / 跨域 `?token=` WS 正常）、（4）私有+开Turnstile（401/403 无死循环刷新）。
- [ ] **R-14 双部署与自动构建**：提供纯静态构建脚本（支持 `.env` 注入 `API_BASE`、`TITLE`、`BACKGROUND_IMAGE`、`CSP_API`、`CSP_STATIC`，支持 CF Pages 直传）；附带符合官方第 7 节规范的 GitHub Actions workflow（追加提交到 `dist`、保留源码 commit 信息、配置 `concurrency`、禁止 force push、配置走 Secrets）。

---

## 三、UI / UX 与工程质量核验

- [ ] **Q-01 视觉一致性与明暗双模**：浅色与深色模式（及背景图磨砂模式）下对比度清晰，无文字发灰看不清或边框溢出。
- [ ] **Q-02 响应式适配**：桌面端（1440px / 1280px）与移动端（375px / 390px）均无横向滚动条、无卡片文字截断错位、图表自适应容器宽度。
- [ ] **Q-03 性能与首屏**：构建产物无巨型冗余依赖，构建命令零警告错误。
- [ ] **Q-04 安全卫生**：全仓无明文密码/Token/私钥，未修改 `.gitea/workflows`，已附 `verifications/vvdd.md` 与截图证据。
