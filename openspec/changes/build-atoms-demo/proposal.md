# Proposal

## Why

Atoms 的核心体验是把一句自然语言需求交给智能体团队，得到可交互、可继续修改、可发布的应用，而不只是一段代码或一张静态页面。本项目的目标是在有限时间内交付一个可运行、可体验、可扩展的 Atoms Demo，用来展示 AI 辅助下的产品原型交付能力。

当前仓库只有 Next.js 脚手架。本轮需要实现一个自己的、无需注册的工作台，打通「输入想法 → bili 规划 → william 实现 → neve 验收 → 预览试用 → 对话迭代 → 发布分享」的完整闭环，并让生成的应用拥有可持久化的数据，从而验证这是一款可用的产品而不是 PoC。

## What Changes

- 新增一个 Next.js 全栈应用，包含 Home 项目入口、项目工作台、公开分享页以及后端 Route Handlers。
- 引入匿名工作区：首次访问通过 HttpOnly cookie 获得一个工作区身份，项目、消息、版本和应用数据持久化在 PostgreSQL 中，不需要注册或登录。
- 实现 bili、william、neve 三个角色的 Agent 流水线：bili 拆解需求并产出可验收方案，william 流式生成单文件 HTML 应用，neve 做规则检查与轻量语义复核，发现问题时驱动 william 修复并复检；流程通过 SSE 实时展示。
- 实现版本化迭代：每次生成或修复成功后保存版本快照，支持继续对话生成新版本、停止生成、失败重试和保留上下文。
- 实现沙箱预览：模型生成的 HTML 只进入受限 iframe，注入运行时与 CSP，页面与宿主通过受校验的 postMessage 通信；提供桌面/移动预览、刷新与 Console 错误捕获。
- 实现生成应用数据存储 `window.atoms.storage`：生成应用通过桥接访问服务端 PostgreSQL，预览数据按工作区隔离，公开链接下的数据按访客隔离。
- 实现发布/分享：当前版本可发布为稳定公开链接，可重新发布更新，公开页可交互且数据不随刷新丢失。
- 增加输入校验、限流、并发保护、四态 UI、基础可访问性、单元测试、OpenSpec 规划和部署文档。
- 本轮不包含：方案审批门、点击元素可视化编辑、在线改代码、Remix 克隆、多文件/框架构建与真实后端生成、语义/视觉自动评审、多人协作、登录注册（均列为后续扩展）。

## Capabilities

### New Capabilities
- `workspace-projects`: 无需注册的匿名工作区、项目创建与列表、刷新后恢复、基于 cookie 的所有权隔离。
- `agent-build-pipeline`: bili/william/neve 三角色分工、规划/生成/验收/修复流程、流式活动事件、版本快照、迭代、停止与重试。
- `live-preview`: 受沙箱与 CSP 约束的实时预览、运行时注入、桌面/移动切换、刷新与 Console 错误捕获。
- `generated-app-storage`: 生成应用使用的 `window.atoms.storage` API 及服务端持久化，预览数据归属与公开链接下的访客隔离规则。
- `publishing`: 当前版本的稳定公开链接、重新发布、公开页交互与发布边界。

### Modified Capabilities
（无；本项目为全新应用，尚无既有 specs。）

## Impact

- 应用代码：新增 `src/app` 页面与 Route Handlers、`src/components` UI、`src/lib` 数据库/Agent/运行时/校验模块。
- 数据：新增 PostgreSQL 表与 Drizzle 迁移，覆盖工作区、项目、消息、运行、版本、应用 KV 和发布记录。
- 外部依赖：Next.js 16、React 19、Tailwind CSS 4、Drizzle ORM、PostgreSQL 驱动、Zod、Radix 原语、DeepSeek OpenAI 兼容 API（通过环境变量配置）。本地开发使用 Docker PostgreSQL，生产部署目标为 Vercel + Neon。
- 安全边界：模型输出不直接进入宿主 DOM；生成代码运行在无 same-origin 权限的 iframe 中并受 CSP 约束；API key 不进入客户端或仓库。
- 工程流程：新增 OpenSpec 规划文档、测试与 CI 配置，为后续扩展保留清晰的规格基线。
