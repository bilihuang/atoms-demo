# Design

## Context

仓库当前仅有 Next.js 16.5.3 / React 19.3.1 / TypeScript / Tailwind CSS 4 的空白脚手架（`src/app/page.tsx` 为 Hello World），尚无业务代码、数据库或测试。目标是在一次 6–8 小时的集中开发中交付可上线演示的 Atoms Demo，因此需要优先保证主流程可靠、数据不丢，并控制需要自行运维的基础设施数量。

已确定的约束与选择：

- 界面以中文为主，保留英文衬线标题的视觉气质；不复制 Atoms 的 logo、头像或文案。
- 团队固定为 bili（Team Lead / 策划）、william（Engineer）、neve（QA）；代码作者只有 william。
- 主部署目标为 Vercel + Neon（用户当前没有已备案域名，不把腾讯云 IP 访问作为主链接）；代码保持可在 Docker + PostgreSQL 上运行的兼容性。
- 模型为 DeepSeek 的 OpenAI 兼容 Chat Completions，key 仅存服务端环境变量。开发与测试提供 mock provider。
- 公共仓库为 `bilihuang/atoms-demo`；GitHub SSH 授权与本机部署账号需要在交付前由用户配合完成。

本设计只覆盖 proposal 中承诺的 P0 与 P1-A；P1-B（Console 修复按钮、版本恢复、代码查看、数据面板）作为后续独立变更处理。

## Goals / Non-Goals

**Goals:**

- 用一个 Next.js 全栈应用完成匿名工作区、项目、Agent 生成、预览、持久化数据和发布。
- 生成的应用必须是可交互、可持久化、可发布的单文件 Web 应用，预览必须与宿主安全隔离。
- Agent 流程（规划、生成、QA、修复）有清晰的职责、结构化输出、可测试的边界和可恢复的失败行为。
- P0 主流程在浏览器刷新、运行失败、重复提交和配额边界下仍然一致且可解释。
- 本地可用 Docker PostgreSQL 开发，线上可用 Vercel + Neon 部署。

**Non-Goals:**

- 不支持生成 React/Vue 等框架工程、npm 依赖、真实后端或任意用户代码构建。
- 不做登录注册、多人协作、支付、SEO/广告专家、数据分析专家或动态角色路由。
- 不做计划审批门、点击元素编辑、在线改代码、Remix、消息排队或服务端断线续生成。
- 不承诺生成的应用满足生产级安全/交易/隐私要求；生成代码本身仍视为不可信内容。
- 不做语义/视觉级的自动端到端测试（截图对比、DOM 行为回归）。

## Decisions

### 1. 单体全栈 Next.js + PostgreSQL

前端、后端 API 与 Agent 编排放在同一个 Next.js 应用里，使用 App Router、React Server Components 读取初始数据、Route Handlers 处理变更与流式响应、SSE 推送运行事件。数据库使用 PostgreSQL + Drizzle ORM，本地通过 Docker Compose 启动，线上使用 Neon。

- 理由：6–8 小时内不需要服务拆分；同源 cookie、SSE、类型共享最简单；Vercel 和 Docker 都能运行同一套代码。
- 备选：独立 FastAPI/Node 服务 + Vite 前端，会增加跨域、cookie、部署与流式代理的复杂度，收益不足。
- 应用名与路由：`/`（Home/项目列表）、`/projects/[id]`（工作台）、`/s/[slug]`（公开页）、`/api/*`（数据与运行接口）。

### 2. 匿名工作区身份

首次访问通过 Next.js 16 的 `proxy.ts`（原 middleware）写入 HttpOnly、SameSite=Lax 的匿名工作区 cookie（生产环境 Secure）。cookie 只存一个随机 ID；所有项目、消息、版本、应用 KV 都通过该 ID 在服务端鉴权。数据库按需创建 workspaces 行。

- 理由：无需注册，刷新/重开浏览器可恢复；cookie 不承担数据存储。
- 边界：这是无密码的 bearer 能力，不是安全边界；README 会说明不要存敏感数据；cookie 被清除后无法再定位原工作区（数据仍在库里但不可恢复），跨设备恢复作为后续扩展。
- 首次请求时 proxy 同时把 ID 写入下游可见的请求 cookie，保证 Server Component 第一次渲染就能读到工作区。

### 3. 数据模型（Drizzle）

- `workspaces`: id, createdAt。
- `projects`: id, workspaceId, name, summary, brief (jsonb), type, createdAt, updatedAt, currentVersionId。
- `messages`: id, projectId, role, agent (bili/william/neve/null), kind (text/plan/version/error), content, data (jsonb), createdAt。
- `runs`: id, projectId, workspaceId, userMessageId, status (queued/running/succeeded/failed/cancelled), plan (jsonb), error, startedAt, finishedAt, createdAt。以 `(projectId)` 上的活跃状态检查实现单项目单运行，以 workspace + 时间窗口统计配额。
- `versions`: id, projectId, number（唯一约束 projectId+number）, html, summary, plan (jsonb), parentVersionId, createdAt。
- `app_kv`: namespace, key, value (jsonb), updatedAt；主键 (namespace, key)。
- `publications`: id, projectId（唯一）, slug（唯一）, versionId, createdAt, updatedAt。

所有写操作使用事务：创建 user message + queued run；领取 run 时原子更新状态；成功时在一个事务内计算版本号、插入 version、更新 currentVersionId、写入终态和消息。

### 4. Agent 编排：自研轻量 TypeScript 流水线

不引入 LangChain/LangGraph/CrewAI。用一个显式、可测试的 `orchestrator` 驱动三步流水线，DeepSeek 通过 OpenAI 兼容接口调用（Node runtime 中发请求）。所有 Agent 输出先经过 Zod 校验，再决定落库。

**bili（Team Lead / 策划）**

- 输入：用户请求、项目 brief、是否存在当前版本及其摘要。
- 输出 JSON：`title`（仅首次或明确改名时更新）、`summary`、`planSteps[]`、`acceptance[]`（可验收点）、`dataKeys[]`。
- 要求：把用户请求收敛成可执行的最小改动；迭代时保留既有功能并产出更新后的完整验收点；不写代码。

**william（Engineer）**

- 输入：bili 的完整方案、项目 brief、当前版本 HTML（迭代时）、neve 的问题清单（修复时）。
- 输出：流式输出的完整单文件 HTML；系统提示固定输出契约：内联 CSS/JS、无外部资源（脚本/样式/字体/图片）、使用 `window.atoms.storage` 做持久化、不使用 localStorage/cookie/fetch、不使用 alert/confirm/prompt、响应式、可键盘操作、有现实种子数据与空/错误状态。
- 每轮输出独立完整文件，不依赖 DOM 之外的补丁；版本以完整快照保存，简化回滚与校验。

**neve（QA / 验收）**

- 输入：用户原始请求、bili 验收点、候选 HTML、运行时/结构规则。
- 阶段一：确定性检查（HTML 可提取、结构完整、无外部脚本/异步网络依赖、符合存储契约、大小限制）。
- 阶段二：一次轻量 LLM 语义复核，只输出 JSON `{verdict, issues[]}`，不写代码；关注缺失的验收点、明显的逻辑错误与运行时约束违背。
- 发现 blocking issues：把问题清单发回 william 做一次修复，再复检；最多一轮。
- 通过后才交付版本。修复仍失败则 run 失败，保留旧当前版本；若规则已失败则先走一次修复。
- 语义复核可通过环境变量关闭；默认在配置了模型时开启。调用失败/返回非法 JSON 时先重试一次；仍失败则 run 失败并保留上下文（不把未验收结果当成功交付）。

运行事件（SSE）：`run.started`、`step`（bili/william/neve 步骤开始/结束）、`plan`、`build.progress`（字符数/行数）、`qa`、`message`、`version`、`run.completed`、`run.failed`。服务端在成功时只写终态版本；取消/断开连接时中止模型请求并标记 cancelled，不写版本，保留用户消息与旧版本。

运行控制：

- 客户端先 `POST /api/projects/:id/runs` 创建 queued run，再 `POST /api/runs/:runId/stream` 原子领取并读取 SSE。重试通过独立端点复用同一 user message 创建新 run，避免重复消息。
- 项目页发现 queued run 时自动领取；每次只允许一个领取者，其他客户端收到冲突状态。
- 停止生成由客户端中止 fetch 触发；服务端监听 `request.signal` 并中止上游模型。失败/取消后 UI 从持久化的 run 状态恢复 retry 入口。
- 每个工作区每日运行配额（默认 20，可通过环境变量配置），超限返回可解释错误。

### 5. 生成应用契约与存储桥

生成产物是自包含单文件 HTML。保存的版本存原始 HTML；渲染时再组合 CSP 与运行时脚本，因此运行时升级不会污染用户版本。

- iframe 使用 `sandbox="allow-scripts allow-forms"`，不加 `allow-same-origin`；CSP 通过 meta 注入：`default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-src 'none'`。模型生成的 HTML 永远不会被宿主直接插入自己的 DOM。
- 运行时在 `<head>` 中先于应用脚本注入，暴露 `window.atoms.storage`（`get/set/remove/keys`，均返回 Promise）。应用与宿主只通过 `postMessage` 通信；宿主只接受来自当前 iframe `contentWindow` 的消息，并用 Zod 校验消息结构。
- 存储命名空间：预览为 `preview:<projectId>`，公开页为 `public:<slug>:<visitorWorkspaceId>`。预览 API 通过工作区 cookie 鉴权；公开 API 通过 publication slug + 访客匿名工作区 cookie 鉴权。同名 key 在不同命名空间互不可见。
- 限制：key 长度 ≤ 100、单值序列化后 ≤ 64KB、单命名空间 key 数 ≤ 200；超限或非法 JSON 均返回错误，不写库。`get` 不存在返回 null。
- 生成代码中的 `console.error/warn`、全局 error/unhandledrejection 被 runtime 捕获并上报；宿主在 Console 面板显示（P0 只做捕获/展示；AI 修复按钮属于 P1-B）。
- 读取/写入通过宿主调用服务端 API，避开 sandbox iframe 无 same-origin 导致 localStorage 不可用的问题，也让数据真正跨刷新持久化。

### 6. 发布/分享

每个项目最多一个 publication，slug 用高强度随机 URL-safe 字符串生成且唯一。发布将 publications.versionId 指向当前版本；之后的新版本不影响公开页，直到再次发布更新同一 slug。公开页 `/s/[slug]` 只加载已发布版本与公开运行时/存储桥，不展示项目消息、其他版本或工作区入口。公开页的存储按访客隔离（访客匿名工作区 cookie），不与作者预览数据互通。

### 7. UI 与交互

- 视觉：Home 采用深色画布、衬线英文大标题 + 中文主文案、三角色头像；工作台采用暖白底色、左 Chat 右 Preview。品牌名使用「Atoms Demo」并注明非官方项目。
- 头像使用独立设计的 emoji + 渐变底，不复用官方素材；角色标签：bili（Team Lead/策划）、william（Engineer）、neve（QA）。
- 工作台布局：侧边栏项目列表、聊天面板、预览面板；移动端侧边栏抽屉、Chat/Preview 切换；避免整页横向滚动。
- 组件与可访问性：语义化 HTML，所有图标按钮有可访问名称，表单有 label，Radix 原语处理对话框/菜单/焦点回收，提供可见焦点和 `prefers-reduced-motion` 处理；加载/空/错误/成功状态齐全。
- 字体使用随包分发的 fontsource 文件（衬线标题 + 无衬线正文），不依赖运行时外网。
- 视觉 token 通过 Tailwind CSS 4 主题变量集中定义，不在组件里散落硬编码品牌色。

### 8. 模型接入与配置

- 环境变量：`DATABASE_URL`、`DEEPSEEK_API_KEY`、`DEEPSEEK_BASE_URL`（默认 `https://api.deepseek.com`）、`DEEPSEEK_MODEL`（默认 `deepseek-chat`）、`LLM_MODE`（`deepseek`/`mock`）、运行配额参数。
- 客户端永远看不到 key；所有 LLM 调用在服务端。系统/Agent prompt 与输出契约集中在 `src/lib/agents/prompts.ts`，与调用层分离。
- 请求设置超时、取消和最多一次重试；JSON 输出用 `response_format: json_object` 加 schema 校验，HTML 输出只做提取与规范（去除 markdown fence、截取文档范围），不信任模型输出。
- mock provider 返回固定的小型 Todo 应用与固定方案，用于无 key 本地开发和确定性单测；UI 在 mock 模式下有明确提示，不伪装成真实模型输出。

### 9. 部署与运维

- 主部署：GitHub 仓库连接 Vercel，数据库用 Neon PostgreSQL。流程为创建 Neon 数据库 → 配 `DATABASE_URL` → 本地执行 Drizzle 迁移 → 配置 Vercel 环境变量（含 DeepSeek key）→ 部署 → 线上验证。
- 备选（本轮未交付）：代码保留 `output: "standalone"`、生产启动脚本与可配置的 `DATABASE_URL`，便于后续容器化；完整的 Dockerfile/Caddy 自托管编排属于 P2，不纳入本轮。
- Vercel 函数流式路由设置 `maxDuration = 300`，单次生成设置 token 上限与超时，避免超过平台限制。
- 密钥不进仓库和客户端；`.env*` 忽略，仅提交 `.env.example`；登录平台的账号动作由用户完成并尽量使用最小权限。
- 数据库迁移向前执行；演示回滚通过 Vercel 部署回滚与数据库备份完成。

### 10. 测试与质量门禁

- Vitest 覆盖纯逻辑：HTML 提取/规范化、CSP/runtime 组合、Zod schema、存储校验、配额/命名空间计算、prompt 构造与 mock provider。
- 可选（P1-B）：Playwright 在 mock 模式下跑「新建 → 规划 → 生成 → 预览 → 发布」冒烟。
- 门禁：`pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm build`；真实模型质量用固定提示词手动回归，不进 CI（非确定性且需 key）。

## Risks / Trade-offs

- **LLM 输出不可控 / 失败率高** → 结构化规划、确定性检查、最多一次修复、可关闭语义复核、mock provider 保底；版本仅在通过后保存；失败保留旧版本和用户消息。
- **QA 语义复核增加时延与成本** → 只读复核且输出很小，限制 issue 数量与修复轮次；提供环境开关；规则检查优先失败可避免无意义的语义调用。
- **单文件限制** → 明确写进 UI/README 与 spec；版本产物保留未来 `files[]` 扩展空间；本轮不伪装支持框架工程。
- **匿名工作区数据可丢失** → 文档明确 cookie 清除、换设备的边界；preview/公开发布数据默认按访客隔离；未来可加恢复码。
- **生成代码的安全风险** → iframe 无 same-origin + CSP 禁外网 + postMessage 校验 + 不直接注入宿主 DOM；公开数据按访客隔离；不承诺对 API key 之外的秘密提供保护。
- **公开链接可滥用生成配额** → 配额只作用于生成；公开页不能触发生成；速率/配额用环境变量控制。
- **Vercel 默认域名在中国网络可达性** → 以 Vercel + Neon 为主的目标已经明确；如果评审网络受限，使用已备好的 Docker 方案切换腾讯云，代码保持可移植。
- **GitHub SSH 与平台账号尚未就绪** → 本地开发不受影响；推送和部署在用户添加 SSH 公钥、完成 Vercel/Neon 登录后执行；密钥不得写入仓库或聊天。
- **时间预算** → 先完成 P0 主流程和发布，再考虑后续变更；UI 花活和额外角色不进入本轮。

## Migration Plan

这是绿地项目，无需数据迁移。上线步骤：

1. 本地安装依赖与 Docker PostgreSQL，执行 Drizzle 迁移，使用 mock provider 验证主流程。
2. 用户准备 DeepSeek key（新 key）、完成 GitHub SSH 授权并创建 Vercel/Neon 账号。
3. 创建 Neon 数据库，配置 `DATABASE_URL`，运行迁移。
4. 将 GitHub 仓库导入 Vercel，配置模型与数据库环境变量，部署 `main`。
5. 线上回归：匿名工作区创建 → 生成 → 刷新预览与数据 → 重开项目 → 迭代 → 发布 → 无痕访问公开页 → 刷新数据仍存在。
6. 回滚：Vercel 部署回退到上一个部署；数据库迁移为向前迁移，演示数据可接受重建。
