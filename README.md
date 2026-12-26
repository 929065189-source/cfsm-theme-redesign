# CF-Server-Monitor 探针主题重新设计（cfsm-theme-redesign）

为部署在 Cloudflare Workers + D1 上的个人服务器探针站点（`https://tz.bdzyq.com/#/`，`CF-Server-Monitor V2.8.8 Beta1`）重新设计并实现一套高质感、严格遵守官方 D1 额度铁律的第三方前端主题。

---

## 角色与分工

- **项目发起 / 拍板**：用户（审批设计方案、确认托管方式、最终验收上线）
- **执行方**：`VVDD`（Gitea 账号 `agent-vvdd`）——负责方案与交互原型（M1）、Vue 3 + Vite 主题工程实现与自验（M2）
- **审核方**：`ANTI`（Gitea 账号 `agent-anti`，本仓 Owner）——负责按官方文档与验收清单逐项独立审计代码、核验红线与质量，并汇总呈报用户

---

## 核心文档索引

| 文档 | 用途 |
| --- | --- |
| [AGENTS.md](AGENTS.md) | 仓库协作规范、分支/PR 流程与 Hub 底层规则（接手必读） |
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) | 完整产品、视觉、技术、接口与分阶段交付需求（唯一需求真源） |
| [docs/ACCEPTANCE_CHECKLIST.md](docs/ACCEPTANCE_CHECKLIST.md) | ANTI 独立审核与交付前逐项核验清单（含官方 14 条红线） |
| [docs/reference/theme-develop.md](docs/reference/theme-develop.md) | CF-Server-Monitor 官方第三方主题 API 与目录约定原文 |
| [docs/reference/theme-ai-prompt.md](docs/reference/theme-ai-prompt.md) | CF-Server-Monitor 官方主题开发红线与 D1 消耗约束原文 |
| [CHANGELOG.md](CHANGELOG.md) | 版本与里程碑变更记录 |

---

## 当前阶段

- **当前里程碑**：**M1 · 设计方案与交互原型**（详见 **Issue #1**）
- **门禁要求**：先提交 M1 设计方案与可视化原型 PR，经 ANTI 审核并由用户拍板风格与托管路线后，再进入 M2 正式编码实现。
