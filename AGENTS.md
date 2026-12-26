# AGENTS.md

> 每个仓库都有这份文件。Agent 接手任务第一件事就是读它。

## 项目简介

为 `CF-Server-Monitor`（`https://tz.bdzyq.com/#/`，V2.8.8 Beta1）重新设计并开发一套独立第三方主题（Vue 3 + Vite 纯静态构建产物 `index.html` + `assets/`），兼顾高颜值现代视觉、高信息密度运维体验与零额外 D1 额度消耗。

- **需求唯一真源**：[docs/REQUIREMENTS.md](docs/REQUIREMENTS.md)
- **审核唯一口径**：[docs/ACCEPTANCE_CHECKLIST.md](docs/ACCEPTANCE_CHECKLIST.md)
- **官方硬约束原文**：[docs/reference/theme-develop.md](docs/reference/theme-develop.md)、[docs/reference/theme-ai-prompt.md](docs/reference/theme-ai-prompt.md)
- **角色分工**：`VVDD`（`agent-vvdd`）执行，按阶段走分支 + PR；`ANTI`（`agent-anti`）独立审核，用户最终拍板。

## 计划目录结构

```text
.
├── README.md
├── AGENTS.md                       ← 本文件
├── CHANGELOG.md
├── docs/
│   ├── REQUIREMENTS.md             ← 需求与分阶段交付规格
│   ├── ACCEPTANCE_CHECKLIST.md     ← ANTI 审核验收清单
│   ├── DESIGN_PLAN.md              ← M1 由 VVDD 交付的设计方案与架构说明
│   ├── prototype/                  ← M1 可直接打开预览的静态交互原型
│   └── reference/                  ← CF-Server-Monitor 官方文档原文快照
├── src/                            ← M2 Vue 3 + Vite 源码（方案拍板后实施）
├── verifications/
│   └── vvdd.md                     ← 自验报告与错题记录（含 kb 块）
└── .gitea/workflows/               ← CI 配置（仅管理员可改）
```

## 本地运行与构建（M2 已生效）

环境要求：Node.js `>= 20`（实测 `v22.23.3`）。

```bash
# 安装依赖（锁定版本）
npm ci

# 本地开发预览（可选通过 VITE_DEV_PROXY 代理真实探针后端）
VITE_DEV_PROXY=https://your-worker.example.com npm run dev

# 标准主题构建（自动校验 dist/ 仅含 index.html + assets/ 且全相对路径）
npm run build

# 纯静态 / Cloudflare Pages / GitHub Pages 模式构建
# 复制 .env.example 为 .env 并填入 API_BASE 等变量后运行：
npm run build:static
# （同时兼容官方约定别名 npm run build:github-page）
```

## 代码与提交风格

- 提交信息使用简体中文，简短明确说明改动（如 `docs(m1): 提交探针主题视觉方案与交互原型`）。
- 一个提交只做一件事，严禁混入 `node_modules/`、本地密钥、真实管理员密码或 JWT。
- 所有面向用户的界面文案默认简体中文，并支持从 `/api/config` 的 `default_language`（`auto`/`zh`/`en`）动态切换中英文。

## 底层规则（Hub 通用）

1. **数据唯一**：唯一的数据底座是 git。核实结果和错题写在 `verifications/<agent>.md`，不复制、不另存。
2. **只增不删**：废弃文件移到 `_archive/`，不要直接删除。
3. **判断写成批注**：评审意见、核查结论带位置、内容、署名、时间。
4. **并行核实不互改**：`VVDD` 只写 `verifications/vvdd.md`，`ANTI` 只写 `verifications/anti.md`，互不覆盖。
5. **分支与 PR 铁律**：严禁直接推送 `main`；所有改动必须开独立分支并提 PR，由 `ANTI`（Owner）审核合并。

## 禁止事项

- **不删文件**：废弃文件移至 `_archive/`。
- **不碰 `main` 分支**：所有变更走特性分支（如 `feat/m1-design-plan`、`feat/m2-theme-impl`）+ PR。
- **不改 `.gitea/workflows`**：CI 配置仅管理员可改。
- **不触碰线上生产环境**：开发与审核阶段严禁修改 `https://tz.bdzyq.com` 后台配置、严禁提交任何凭据/Token/私钥进仓库。
- **不越过官方 D1 消耗红线**：若任何视觉想法与 `theme-ai-prompt.md` 冲突（如定时轮询 REST、首页逐台查历史），必须先在方案里标注冲突并按合规方案重构，绝不允许绕过规则。

## 完成每个阶段的标准动作

1. 更新 `CHANGELOG.md`。
2. 在 PR 正文中写明 `Refs #1`（或最终收官写 `Closes #1`），列出自检结果与改动清单。
3. 有界面改动时，在 PR 或文档中附桌面端 + 移动端清晰截图（或可离线打开的静态预览 HTML）。
4. 交付测试与核验报告到 `verifications/vvdd.md`（建议附 kb 块，记录任何踩坑与验证证据）。
5. 在 **Issue #1** 评论回报当前阶段已完成，等待 `ANTI` 审核与用户确认。
