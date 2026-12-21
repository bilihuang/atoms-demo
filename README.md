# Atoms Demo

**From a sentence to a working app.**

一个非官方的 Atoms-like 演示：把一句自然语言需求交给 bili、william、neve 三个智能体角色，得到可在浏览器里直接操作、能保存数据、能继续修改、也能发布成公开链接的 React 或 Vue + TypeScript Web 应用。

> 这不是 Atoms 官方产品。界面、文案与视觉均为独立设计，没有使用官方 logo、头像或素材。
>
> 当前状态：P0 + P1-A 已完整交付；P1-B 已完成版本切换/恢复、React/Vue 多文件工程生成与文件树式只读代码查看；代码已推送到公开仓库，Vercel + Neon 线上部署与线上浏览器验收已通过。
>
> 实现思路、当前完成度与后续优先级：[交付说明](<docs/DELIVERY.md>)。

- 代码仓库：<https://github.com/bilihuang/atoms-demo>
- 线上 Demo：<https://atoms-demo-mu.vercel.app>
- 线上验收生成的公开样例（React 工程）：<https://atoms-demo-mu.vercel.app/s/uBXt5T1vA1PewC5J>
- 线上验收生成的公开样例（Vue 3 工程）：<https://atoms-demo-mu.vercel.app/s/8eo5773hCGmyXBIN>

[![CI](https://github.com/bilihuang/atoms-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/bilihuang/atoms-demo/actions/workflows/ci.yml)

![Home](docs/screenshots/home.png)

## 它解决什么问题

大多数「AI 写应用」的演示停在“生成了一段代码”。这个 Demo 想验证的是更完整的一条产品链路：

1. 用户用自然语言描述需求。
2. bili 把需求整理成可验收的计划。
3. william 写出一个真的能运行的 Vite + React 或 Vue + TypeScript 工程；平台脚手架固定，React 用 esbuild、Vue 用 Vite + 官方 Vue 插件编译成沙箱可运行的预览。
4. neve 做规则检查和轻量语义复核；不通过就驱动一次修复，再复验。
5. 用户直接在沙箱预览里点击、输入、刷新，生成应用的数据写到 PostgreSQL。
6. 用户继续对话迭代，每个成功版本都成为不可变快照。
7. 用户把当前版本发布为公开链接；公开页里的数据按访客隔离。

整个过程没有注册/登录。匿名工作区由 HttpOnly cookie 表示，项目、消息、版本和应用数据都持久化在数据库里。

## 截图

以下截图来自线上验收（Vercel + Neon + 真实 DeepSeek），不是 Mock 模式；Home/工作台/公开页为 2026-12-18，Vue 代码查看为 2026-12-21。

| 项目工作台 | 公开分享页 |
| --- | --- |
| ![Workspace](docs/screenshots/workspace.png) | ![Public app](docs/screenshots/public-app.png) |

React 工程与文件树（只读代码查看，默认打开 `src/App.tsx`）：

![React project and file tree](docs/screenshots/react-code.png)

Vue 3 工程与文件树（只读代码查看，默认打开 `src/App.vue`，11 个项目文件）：

![Vue project and file tree](docs/screenshots/vue-code.png)

## 快速体验

### 只需要先看到效果

```bash
docker compose up -d db
cp .env.example .env.local
pnpm install
pnpm db:migrate
pnpm dev
```

打开 <http://localhost:3000>。不配置 `DEEPSEEK_API_KEY` 时会自动进入 **Mock 模式**：使用内置的 Daylist 待办应用和固定规划，完整演示规划、生成、验收、预览、迭代和发布；界面会明确标注“Mock 模型”，不会冒充真实模型输出。

想看真实 DeepSeek 生成，把新 key 写进 `.env.local` 的 `DEEPSEEK_API_KEY`（也可显式设 `LLM_MODE=deepseek`）后重启即可。**不要把 key 提交到仓库。**

要求：Node.js >= 22、pnpm 9.15.9、Docker（本地数据库）。应用本身不依赖任何运行时外部资源，字体通过 Fontsource 随包分发。

### 演示脚本

1. 在 Home 输入「做一个待办应用」，按 Enter。
2. 看 bili 的 Plan 卡、william 的流式写入步骤、neve 的验收结果。
3. 在右侧预览里添加待办、勾选完成、切换筛选。
4. 刷新页面，或点预览工具栏的刷新按钮；刚写的数据还在。
5. 在聊天底部继续输入「把主题改成暖色」，生成 Version 2。
6. 点右上角「发布」，打开公开链接；在无痕窗口打开同一个链接。
7. 无痕窗口里添加一条自己数据，再刷新；数据仍在。它和所有者预览数据、另一个访客的数据互不可见。
8. 打开预览工具栏「控制台」；生成应用的 `console.error/warn`、未捕获异常和未处理 rejection 会显示在这里。

Mock 生成较快；真实模型下步骤会明显更慢。生成过程中可以停止，失败/取消后可重新尝试。

## 三个角色

| 角色 | 身份 | 负责 | 产出 |
| --- | --- | --- | --- |
| **bili** | Team Lead / 策划 | 拆解用户意图、定义验收点、决定数据键 | JSON 任务简报：标题、摘要、步骤、验收点、dataKeys |
| **william** | Engineer | 唯一代码作者；流式写出完整 React 或 Vue 源文件；在 neve 要求后最多修复一次 | 完整工程源文件（React：`src/App.tsx`；Vue：`src/App.vue`；以及样式和可选组件） |
| **neve** | QA / 验收 | 确定性规则检查 + 可选的轻量语义复核；发现问题时驱动一次 william 修复并复检 | QA 结果、问题清单、通过/不通过 |

关键约束：

- 只有 william 写代码；bili 和 neve 不写实现。
- 最多一轮修复，避免无限循环和成本失控。
- **最终 neve 通过才会保存版本**；失败或取消不会覆盖当前版本。
- 规划、QA 输出都先经过 Zod 校验，非法输出不会进入数据库。
- 每个版本记录把代码归属给 william，验收归属给 neve。
- neve 的语义复核可通过 `NEVE_SEMANTIC_REVIEW=off` 关闭；规则检查始终运行。

## 方案

### 1. 单体全栈 Next.js

- Next.js 16 App Router、React 19、TypeScript、Tailwind CSS 4；React 生成工程由 esbuild 编译成预览，Vue 工程由 Vite + `@vitejs/plugin-vue` 编译。
- Route Handlers 处理项目、运行、KV、发布和 SSE。
- 服务端组件读取初始项目状态；客户端 `useProjectSession` 负责运行事件状态机和恢复。
- PostgreSQL 16 + Drizzle ORM；本地 Docker，线上目标 Neon。
- Next.js 16 用 `proxy.ts`（middleware 的替代）签发匿名工作区 cookie，并把工作区 ID 写入上游请求头，保证首次 Server Component 渲染就能读到。

### 2. 自研轻量 TS 编排，不引入 LangChain / LangGraph / CrewAI

流水线很短、事件是产品可见的：`run.started`、`step`、`build.progress`、`qa`、`message`、`version`、`run.completed` / `run.failed`。直接写一个可测试的 TypeScript 编排器，比引入框架更容易控制：

- 每个 Agent 的提示词和输出契约；
- 确定性规则检查；
- 一次修复边界；
- 中止与超时；
- SSE 顺序和版本落库时机。

DeepSeek 通过 OpenAI 兼容的 Chat Completions 调用：规划、语义复核用 JSON 输出，实现阶段用流式输出。模型/key 只在服务端环境变量中读取。

验收失败与重试的可解释性：

- 运行中的 QA 事件会在活动卡片中直接列出阻塞/建议问题、来源（规则/语义）和对应验收点；失败后最后一轮 QA 会持久化到 `runs.qa`，刷新页面后错误卡仍会展示完整问题，而不只是“验证不通过”。
- william 自动修复严格限制为 1 轮，避免模型反复改坏或成本失控；仍未通过时会保留上一版本，并等待用户查看问题后确认是否重新尝试。
- 语义复核是可选层；如果 neve 连续返回不可解析的复核结果，系统会降级到确定性规则与编译检查，并在版本卡中明确标注“语义复核未完成”，不再让 reviewer 的格式问题直接毁掉一次已经可交付的生成。
- 确定性存储检查会接受 `window.atoms?.storage`、解构等价的持久化写法，避免把正确的实现误判为“没有使用持久化存储”。

### 3. 匿名工作区而非注册

- `atoms_ws` cookie：HttpOnly、SameSite=Lax、生产 HTTPS 下 Secure，保存一个随机 UUID。
- 首次访问由 `proxy.ts` 颁发；同一浏览器后续请求复用。
- 所有 API 都用工作区 ID 做所有权查询；跨工作区访问返回 404。
- 这是**无密码 bearer 能力**，不是安全账户：清 cookie 等于失去原工作区入口，换设备不能恢复，不应存储敏感数据。跨设备恢复和真正登录留给后续。

### 4. 生成应用契约

新建项目时不在问答界面展示技术栈选择控件；服务端从首条需求文本识别显式指定的 React / Vue，未指定时默认 React。技术栈保存为项目级 `stack`，创建后不可变；已有项目默认为 React。生成产物是完整的 Vite 工程：

- **React**：固定脚手架提供 `package.json`、`index.html`、`vite.config.ts`、`tsconfig.json`、`src/main.tsx` 和运行时类型声明；模型生成 `src/App.tsx`、`src/styles.css` 及可选 `.tsx`/`.ts`/`.css`，默认导出 App。
- **Vue**：固定脚手架提供 `package.json`、`index.html`、`vite.config.ts`、`tsconfig.json`、`src/main.ts`、`src/vite-env.d.ts` 和运行时类型声明；模型生成 `src/App.vue`、`src/styles.css` 及可选 `.vue`/`.ts`/`.css`。`src/App.vue` 必须包含 `<template>` 与 `<script setup lang="ts">`，`src/main.ts` 使用 `createApp(App).mount("#app")`。
- 两栈都只允许各自框架的运行时（Vue 仅 `vue`）和相对模块，不支持 Vue Router/Pinia 等额外依赖、任意 npm 包、外部 URL、网络请求或原生浏览器存储 API。安全/离线规则、`fetch`/XHR/WebSocket/`localStorage`/cookie/`eval`/`alert` 等禁用项、`window.atoms.storage` 持久化、可访问性和棋盘游戏几何约束对所有技术栈一致。
- Vue 的 reactive 对象在写入 `window.atoms.storage` 时由预览运行时先做 JSON 快照，避免 structured clone 无法克隆 Proxy；业务代码仍应传普通 JSON 数据而非 ref 对象自身。
- React 用 esbuild 把 `src/main.tsx` 编译成内联 JS/CSS；Vue 用 Vite 的编程式 build + `@vitejs/plugin-vue` 编译成内联 JS/CSS（含 SFC 和 scoped CSS）；两者都经过同一套规则检查、编译检查、可选 neve 语义复核，全部通过后才保存为不可变版本。确定性规则继续检查四列方形棋盘的等高行轨道/方形格子；Vue 项目的 `.vue` 模板和脚本也在安全、导入与存储校验范围内。

版本同时保存完整的 React/Vue 源文件（`files` JSONB）和编译后的预览 HTML。CSP 和运行时脚本仍在渲染时注入，因此运行时可以独立升级；旧版本只有单文件 HTML 时仍保留兼容，代码查看回退为单个 `index.html`，默认代码文件按技术栈分别为 `src/App.tsx` / `src/App.vue`。

### 5. 沙箱预览

生成代码永远不会被插入宿主 DOM。它在 iframe 中运行：

- `sandbox="allow-scripts allow-forms"`，**没有 `allow-same-origin`、top navigation 等权限**；
- 渲染时注入 CSP：`default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-src 'none'`；
- 运行时在应用脚本前注入 `window.atoms.storage`，只通过 `postMessage` 与宿主通信；
- 宿主只接受来自当前 iframe `contentWindow` 的消息，并用 Zod 校验消息结构；
- 运行时的 15 秒超时把存储失败变成可被生成应用捕获的 rejection；
- 宿主不会执行生成代码的文本；编译后的预览文档也不会进入主文档。

### 6. 生成应用数据

`app_kv` 用 PostgreSQL JSONB 保存，key 和值都有上限（key ≤ 100 字符，序列化值 ≤ 64KB，单命名空间 ≤ 200 个 key）。

| 场景 | 命名空间 | 归属 |
| --- | --- | --- |
| 工作台预览 | `preview:<projectId>` | 工作区 cookie |
| 公开页 | `public:<slug>:<visitorWorkspaceId>` | 公开链接 + 访客 cookie |

因此：作者预览数据不会进入公开页；不同公开访客也互不可见；公开页刷新或重开，访客自己的数据仍在。公开页只会读取 publication 指向的版本快照，不展示聊天、其他版本或项目元数据。

### 7. 发布

- 公开 slug 使用 12 字节安全随机数生成（base64url），不可猜测。
- 一个项目最多一个 publication；重复发布更新同一个 slug，旧访客数据保留。
- 迭代产生新版本后，公开页继续服务旧版本，直到再次发布。
- 未生成版本时不能发布。
- 工作台明确显示当前版本与已发布版本的关系（未发布 / 已发布 vN / 已发布 vN · 有更新）。

### 8. 版本历史与代码查看

- 预览工具栏中的版本号可以打开版本历史；可以切换到任意历史版本查看，预览切换不会改变当前版本。
- 查看历史版本时，对话输入会暂停，避免基于错误的基础版本继续迭代；可以在提示条或版本历史中返回当前版本。
- “恢复为当前”会用旧版本内容创建一个新的当前版本快照：版本号递增，原历史版本保持不变，之后的迭代从恢复后的内容继续。
- 代码按钮以只读方式显示当前预览版本的文件树和选中文件内容，包含行号、字符数和“复制当前文件”；默认打开 `src/App.tsx`。旧的单文件版本显示单个 `index.html`。代码只作为文本展示，不进入宿主 DOM，也不提供在线编辑。

### 9. 工作台导航与加载

- Home 和项目页共享持久化的工作区布局，左侧栏在导航时保持挂载；路由级 loading 在点击后立即显示与目标页面匹配的骨架。
- Home 链接完整预取；项目列表前 4 个最近项目完整预取，其余项目在悬停或键盘聚焦时预取，点击时始终有即时加载反馈。
- 项目页只请求当前版本的编译 HTML 与源文件，历史版本只取元数据；项目列表不读取 brief；侧边栏和 Home 在单次渲染内复用项目列表查询。
- 新建项目完成导航后刷新工作区布局，新项目会立即出现在侧边栏，而不必等待第一次生成结束。

## 数据模型

| 表 | 作用 | 关键字段/约束 |
| --- | --- | --- |
| `workspaces` | 匿名工作区 | `id` |
| `projects` | 项目 | `workspaceId`、标题/摘要、`brief` JSON、`stack`（react/vue，默认 react，创建后不可变）、`currentVersionId` |
| `messages` | 对话与交付物 | role、agent、kind（text/plan/version）、content、data JSON |
| `runs` | 一次生成任务 | status（queued/running/succeeded/failed/cancelled）、plan、error、qa（最后一轮 QA 详情，JSONB）、起止时间；项目级活跃运行唯一索引 |
| `versions` | 不可变版本快照 | `(projectId, number)` 唯一、html（编译预览）、files（React/Vue 源文件 JSONB，旧版本为 null）、summary、plan、parentVersionId |
| `app_kv` | 生成应用数据 | `(namespace, key)` 主键、jsonb value、updatedAt |
| `publications` | 公开链接 | projectId 唯一、slug 唯一、versionId |

写操作在事务中执行：创建项目 + 初始用户消息 + queued run；领取 run 时原子更新 queued → running；成功时在事务内分配版本号、写入版本与消息、更新当前版本、写终态。每日配额（默认 20 次/工作区/UTC 日）和活跃运行检查都在事务内完成；配额判断前会锁定工作区行，避免并发请求同时看到“还差一次”而突破配额。

## 取舍

| 选择 | 原因 | 代价 |
| --- | --- | --- |
| React + Vite 多文件工程，服务端 esbuild 编译预览 | 产物有真实的工程结构与文件树；React 组件、类型和样式边界清晰，同时仍保持离线沙箱、不可变版本和公开分享 | 固定 React/TypeScript 技术栈；只允许 React 依赖与相对模块，不支持任意 npm/真实后端；编译后的预览 HTML 明显大于单文件原型；运行时依赖 esbuild 与 React 客户端资源 |
| Vue 3 SFC + Vite + TypeScript，服务端 `@vitejs/plugin-vue` 编译 | 覆盖另一类主流前端技术栈，保留 SFC 组件边界、Vite 工程文件树、同一套预览/QA/版本/发布流程 | 固定 Vue 3 技术栈，只允许 `vue` 与相对模块，不支持 Vue Router/Pinia 等额外依赖；运行流需要 Vite、Vue 编译器及其依赖追踪；技术栈创建后不可切换 |
| 自研 TS 流水线，而不是 Agent 框架 | 流程短、事件可见、可测试、依赖少；中止/修复/落库时机完全可控 | 没有现成的观测、记忆、工具生态；后续扩展需要自己补 |
| 每次生成完整项目，而不是增量 patch | 一个版本保存完整源文件与编译预览，QA、版本恢复和发布都基于同一快照 | token 更多、存储更大、模型需要重写全部源文件 |
| 最多一轮修复 | 成本/时延可控，避免死循环 | 复杂问题可能修一轮仍失败；失败时只保留旧版本和错误入口 |
| 匿名 cookie 身份 | 无需注册，首次体验最短 | 不是账户安全边界；清 cookie 或换设备无法恢复；测试环境/生产隐私需注意 |
| 公开页数据按访客隔离 | 避免把 A 的公开输入暴露给 B，且更符合“公开 Demo”语义 | 公开协作/共享状态需要额外设计 |
| PostgreSQL KV，而不是浏览器 localStorage | 数据真正跨刷新、跨重开、服务端可迁移 | 生成应用每次读写都走网络；受 key/大小/数量限制 |
| Vercel + Neon | 无需备案域名与自运维，评审网络通常可访问 | 函数时长/流式限制、依赖平台；Vercel Hobby 计划的函数时长上限需在部署前确认 |
| Mock provider 作为默认回退 | 没有 key 也能本地演示与确定性测试 | 容易被误认为真实模型；因此 UI 明确标注 mock，且 README/测试都区分 |
| 一项目一活跃运行，无队列 | 状态简单，避免并发写版本带来的歧义 | 用户必须等当前运行结束；高并发/多任务体验有限 |

## 完成度

**已经完成并验证（本地 + 线上，Mock + 真实 DeepSeek）：**

- [x] Home → 项目创建 → 规划 → 生成 → QA → 预览 → 迭代 → 发布 → 公开页全链路
- [x] 匿名工作区、跨工作区 404、项目/消息/版本恢复
- [x] bili / william / neve 三角色流水线、规则 QA、语义复核、最多一轮修复
- [x] SSE 事件、取消、失败/取消后重试、配额（20 次/日/工作区）与并发保护
- [x] 沙箱 iframe、CSP、运行时注入、`window.atoms.storage`、项目 KV 与公开 KV
- [x] 桌面/移动预览切换、刷新、Console 错误/警告捕获、发布/更新发布、访客隔离
- [x] 工作台导航：持久侧边栏、路由级加载骨架、项目预取和项目状态查询裁剪
- [x] React + TypeScript 多文件工程生成：固定 Vite 脚手架、源文件解析/规则校验、esbuild 编译、版本与公开页兼容
- [x] Vue 3 + TypeScript 多文件工程生成：从首条需求文本识别技术栈（未指定默认 React、问答页不显示选择器、创建后不可变）、Vue SFC 脚手架与 `.vue` 校验、Vite 编译、Mock/真实 DeepSeek 的预览、QA、版本、恢复与发布
- [x] QA 可解释性：实时与持久化的 neve 问题详情、运行失败卡、语义复核格式异常降级；棋盘/网格游戏的等高布局与无移动不生成校验
- [x] P1-B（部分）：版本历史/切换、旧版本恢复为新快照、只读文件树代码查看（兼容旧 HTML 版本）
- [x] 147 个测试（142 个单元/组件测试 + 5 个 API/数据库集成测试；25 个测试文件）
- [x] GitHub Actions CI：迁移 + lint + typecheck + 单元/组件测试 + 集成测试 + 生产构建
- [x] `pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm test:integration`、`pnpm build` 通过
- [x] 生产 `Dockerfile` + `.dockerignore`（standalone、非 root、容器健康检查）
- [x] OpenSpec：历史 change 已归档；`add-vue-stack-support` 已实现并通过 `openspec validate --strict`（18/18 tasks）；主 specs 同步与归档待审阅后执行
- [x] 用 Chrome 实际走查：键盘新建、API 错误保留输入、失败后重试、停止生成、发布状态、公开页数据；Vue 预览新增/完成待办并整页刷新后数据仍在
- [x] 安全自查：仓库无真实密钥/本机路径；密钥只在服务端环境变量；React/Vue 源文件与编译预览隔离；错误响应不泄露内部异常
- [x] 推送到公开仓库 `bilihuang/atoms-demo`（默认分支 `master`）
- [x] 真实 DeepSeek 端到端生成：上一轮单文件版本本地修复链路；本轮 React 多文件版本本地生成/迭代、线上生成约 24 秒、预览持久化、发布与访客隔离
- [x] Vercel + Neon 线上部署（真实 DeepSeek 与 Neon 连接），线上浏览器验收通过

**本轮未包含 / 后续范围：**

- [ ] P1-B 其余项：Console 错误一键交给 AI 修复、生成应用数据面板
- [ ] 可选：Playwright 在 mock 模式下跑完整浏览器冒烟
- [ ] 登录/跨设备恢复、多人协作、更大范围的多文件/依赖/后端生成、队列与断线续生成
- [ ] Caddy/反向代理与自动 TLS 编排（生产 Dockerfile 已提供，见下方自托管章节）

## 后续我会做什么

按优先级：

1. **线上模型回归与成本/时延监控**：在已上线的 Vercel+Neon 环境用固定提示词做回归（新增/迭代/规则失败/修复成功与失败），记录修复率、时延和失败率。
2. **运行可靠性**：增加运行恢复/清理策略（平台超时或进程被杀后的悬挂 run）、SSE 断线续接、请求队列；评估 Vercel 函数时长上限，必要时把长任务拆成 plan / build / verify 多段。
3. **QA 与测试**：把本次手工浏览器走查变成 CI 里的 Playwright 冒烟；继续补充配额、发布与流式路由的数据库集成测试；增加生成代码的可访问性检查。
4. **P1-B 剩余项**：Console 问题一键修复、生成应用数据面板（版本切换/恢复与只读代码查看已完成）；让迭代更接近 Atoms 的日常使用体验。
5. **产品化**：账号与跨设备恢复、项目分享权限、更完整的工程导出/依赖白名单、团队协作；以及真实用户研究，验证“匿名 + React/Vue 工程 + 对话迭代”是否覆盖主要使用场景。

## 本地运行

### 环境

- Node.js >= 22
- pnpm 9.15.9
- Docker（本地 PostgreSQL 16）
- 可选：DeepSeek API key（OpenAI 兼容接口）

```bash
# 1. 启动本地 PostgreSQL（端口 55432）
docker compose up -d db

# 2. 环境变量模板；本地默认 DATABASE_URL 已可用
cp .env.example .env.local

# 3. 安装、迁移、启动
pnpm install
pnpm db:migrate
pnpm dev
```

打开 <http://localhost:3000>。

生产构建与本地检查：

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

`next.config.ts` 使用 `output: "standalone"`。生产构建可用：

```bash
pnpm build
pnpm start
```

`pnpm start` 会使用 `.next/standalone/server.js`，自动复制 `.next/static` 到 standalone 产物并加载本地 `.env.local`（Node 22 的 `loadEnvFile`）。Vercel 会自行处理这些产物。

### DeepSeek 配置

```bash
# .env.local
DEEPSEEK_API_KEY=<your-new-key>
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
# LLM_MODE=deepseek   # 可省略；有 key 时自动选择
```

- 没有 key 时自动落入 `mock`；`LLM_MODE=mock` 可强制 mock。
- 新 key 只放在 `.env.local` 或部署平台的环境变量中，不提交到仓库、不放进前端。
- 如果 key 在聊天或日志中暴露过，请在 DeepSeek 控制台吊销并重新创建。

### 环境变量

| 变量 | 默认值/是否必填 | 说明 |
| --- | --- | --- |
| `DATABASE_URL` | 必填；本地有默认 | PostgreSQL 连接串；Neon 使用带 `sslmode=require` 的连接串 |
| `DEEPSEEK_API_KEY` | 可选 | 为空 → mock；设置后 → 默认 DeepSeek |
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com` | OpenAI 兼容 API 基址 |
| `DEEPSEEK_MODEL` | `deepseek-chat` | 模型名 |
| `LLM_MODE` | 空 = auto | `deepseek` / `mock`；显式指定时强制模式 |
| `NEVE_SEMANTIC_REVIEW` | `on` | `off` 可关闭语义复核，规则检查始终执行 |
| `MAX_PROMPT_CHARS` | `2000` | 单条需求最大字符数 |
| `MAX_RUNS_PER_DAY` | `20` | 每匿名工作区每日（UTC）运行配额 |
| `MAX_PROJECT_CHARS` | `200000` | 生成 React/Vue 工程源代码总字符上限；旧部署仍兼容 `MAX_HTML_CHARS` 作为回退 |
| `LLM_JSON_TIMEOUT_MS` | `60000` | 规划/语义复核 JSON 调用超时 |
| `LLM_BUILD_TIMEOUT_MS` | `240000` | 生成流超时（规划、语义复核与编译另有独立保障） |
| `LLM_MAX_OUTPUT_TOKENS` | `16000` | 单次生成输出上限；复杂多文件工程需要足够预算 |

集成测试另用 `TEST_DATABASE_URL` 指向一次性测试库；它不是应用运行时配置，未设置时 `pnpm test:integration` 会明确报错而不是回退到生产库。

## 线上部署（Vercel + Neon）

当前实例已部署在 <https://atoms-demo-mu.vercel.app/>，Neon 数据库迁移已执行。以下步骤用于复现部署或在新环境重建：

1. 在 Neon 创建一个 PostgreSQL 项目，复制连接串（含 `sslmode=require`）。
2. 本地把连接串写进 `.env.local` 的 `DATABASE_URL`，执行：
   ```bash
   pnpm db:migrate
   ```
   迁移不会在 Vercel 构建时自动执行；上线前必须先对目标数据库执行一次。
3. 将 GitHub 仓库导入 Vercel，设置环境变量：
   - `DATABASE_URL`：Neon 连接串
   - `DEEPSEEK_API_KEY`：新的真实 key（如先用 Mock 演示可不填）
   - 可选：`LLM_MODE`、`MAX_RUNS_PER_DAY` 等
4. 使用默认构建命令 `pnpm build`，部署。
5. 用无痕窗口走一遍：
   `新建 → 规划 → 生成 → 预览操作 → 刷新数据保留 → 重开项目 → 迭代 → 发布 → 无痕打开公开页 → 访客数据刷新保留`。
6. 在仓库 About/README 补充线上 Demo URL。

注意：

- 生成流的 Route Handler 使用 Node runtime，声明了 `maxDuration = 300`。部署前请确认当前 Vercel 计划的函数/流式时长上限能覆盖完整生成流程；如果计划上限更低，真实模型可能在该时间被截断。Mock 模式不受影响。
- Vercel 需要 Node 22；仓库通过 `engines.node` 约束。
- 公开页依赖访客 cookie 做数据隔离；清 cookie 后会得到一个全新的访客数据空间。
- 如果评审网络无法访问 Vercel 默认域名（见下一节网络说明），本地 `pnpm dev` + Mock 模式仍可完整演示产品链路。

### Docker 自托管（fallback）

仓库提供生产级 `Dockerfile`，运行与 Vercel 相同的 Next.js standalone 产物。镜像不包含数据库，也不会读取或打包仓库中的 `.env.local`；运行时通过环境变量配置。

```bash
# 1. 启动本地数据库（示例；已有外部 PostgreSQL/Neon 可跳过）
docker compose up -d db

# 2. 先对目标数据库执行迁移
#    镜像本身不包含 drizzle-kit 和源码，迁移应在源码目录执行。
DATABASE_URL='postgres://atoms:atoms@localhost:55432/atoms' pnpm db:migrate

# 3. 构建应用镜像；运行时变量放在未提交的 .env.production 中
docker build -t atoms-demo .
cp .env.example .env.production
# 编辑 .env.production：至少填写 DATABASE_URL；需要真实模型时填写 DEEPSEEK_API_KEY
docker run --rm --name atoms-demo -p 3000:3000 --env-file .env.production atoms-demo
```

打开 <http://localhost:3000>。

- 容器以非 root 用户运行，带有 `/` 健康检查；`PORT` 可通过环境变量覆盖。生产环境请使用自己的数据库凭据，不要使用本地示例的 `atoms`/`atoms`。
- 容器内的 `localhost` 指容器自身。连接宿主机数据库时请使用 `host.docker.internal`、同一个 Docker 网络中的服务名，或外部数据库地址；Neon 连接串需带 `sslmode=require`。
- 当前没有随仓库提供 Caddy/反向代理与自动 TLS 编排，请按部署环境配置。

## 测试与验证

自动化测试（无网络、无真实模型、无数据库依赖）：

```bash
pnpm test
```

API/数据库集成测试使用真实 PostgreSQL，要求一个独立的测试数据库，不能指向生产库：

```bash
# 仅本地准备示例；CI 会自动启动临时 PostgreSQL 服务并执行迁移
docker exec atoms-demo-db createdb -U atoms atoms_test
DATABASE_URL='postgres://atoms:atoms@localhost:55432/atoms_test' pnpm db:migrate
TEST_DATABASE_URL='postgres://atoms:atoms@localhost:55432/atoms_test' pnpm test:integration
```

CI 会在临时 PostgreSQL 16 服务上自动执行迁移，并运行 lint、类型检查、单元/组件测试、API/数据库集成测试和生产构建。测试流程见 `.github/workflows/ci.yml`。

当前 142 个单元/组件测试（24 个文件）和 5 个 API/数据库集成测试（1 个文件），主要覆盖：

- 环境变量解析/mock 回退
- CSP/runtime 组合；React 文件块解析、路径/依赖/安全/存储约束与 esbuild 编译
- Vue 工程契约：`src/App.vue`/`<script setup lang="ts">`、`.vue` 解析与导入/安全/存储扫描、Vite 编译、reactive Proxy 的 storage JSON 快照
- DeepSeek provider 的 JSON/流式/超时/取消行为（假 fetch）
- bili/william/neve prompt 与 Zod schema
- 编排器事件顺序、规则 QA、语义 QA、一次修复、修复失败、取消；Vue 编译失败修复与 Vue mock 端到端
- 配额、KV 限制、SSE 分块解析、运行时桥消息校验
- DeepSeek 流式 `finish_reason` 传递、输出截断检测与自动修复提示
- 客户端运行状态机（`useProjectSession`）：流事件、终端状态、失败重试、版本切换与恢复
- 版本历史对话框与带文件树的只读代码查看组件
- QA 问题详情的活动卡/失败卡/版本卡展示、语义复核格式异常降级、运行 QA 的数据库持久化
- 四列方形棋盘的等高轨道/方形格子确定性校验
- 工作台加载骨架的 Home / 项目路径切换；需求文本技术栈推断（问答页不显示选择器）、Vue 代码树默认 `src/App.vue`、项目列表栈标签
- 项目创建事务与工作区隔离
- 版本读取/恢复 API（含源文件复制）、工作区鉴权、发布快照（真实 PostgreSQL）
- 项目创建 API 的需求文本推断、默认 React、显式覆盖、非法值拒绝与旧项目兼容（真实 PostgreSQL）

真实 DeepSeek Vue 本地验收（2026-12-21，本地 standalone 构建 + 本地数据库 + 真实 DeepSeek API）：

- 输入「做一个简洁的 Vue 待办清单应用，支持添加、完成、删除和筛选，刷新后数据仍然保留，界面用暖色纸张风格。」约 19.6 秒生成 Version 1，共 11 个项目文件（含 `src/App.vue`、`src/main.ts`、`src/styles.css`），bili 规划、william 生成、neve 规则/编译/语义复核全部通过。
- Chrome 中在 Vue 预览新增「真实模型 Vue 验收」、标记完成并整页刷新，数据仍在；无 console error。
- 继续输入「把页面主标题改成「周末清单」，保留全部现有功能与数据。」生成 Version 2（约 12.4 秒，11 个文件）；读取历史 Version 1 源码通过；恢复 Version 1 生成 Version 3，历史版本继续保留。
- 发布 Version 2 后公开页返回 200 并显示「周末清单」；恢复 Version 1 后公开快照仍是 Version 2，验证发布是版本快照。
- Mock 浏览器走查：Vue 预览新增/完成/删除相关操作与整页刷新持久化、Vue 代码查看（13 个文件，默认 `src/App.vue`）、版本 1→2→恢复 3、发布 200 全部通过。

真实 DeepSeek 本地联调（2026-12-18，使用本地测试数据库、真实 DeepSeek API）：

- 输入：「做一个简单的每日待办清单应用」
- 结果：生成 Version 1，共 11 个项目文件（固定脚手架 + `src/App.tsx` / `src/styles.css` + 其他源文件）；bili 规划、william 生成、neve 语义复核通过，React 预览可运行。
- 继续输入：「把页面标题改成「我的每日计划」，保留现有功能。」生成 Version 2：标题已更新，原有功能保留；切换回 Version 1 后，代码查看仍能加载 11 个文件的文件树。
- 说明：这是一次真实模型冒烟，不代表所有提示词的质量与耗时；复杂需求仍需回归。上一轮单文件版本也已完成本地与线上联调（曾出现语义复核发现 2 个问题、触发修复后通过的情况）。

真实 2048 回归（2026-12-18，修复 QA 规则后）：约 15 秒生成 Version 1，12 个项目文件；源文件采用显式四行等高棋盘、`aspect-ratio` 格子和比较整张棋盘的 `moved` 保护，无效移动不生成新方块；本地真实模型预览可运行。

线上 React 工程验收记录（2026-12-18，Vercel + Neon + 真实 DeepSeek）：

- 环境：Vercel Production（Next.js）、Neon PostgreSQL、DeepSeek Chat。当前网络访问 Vercel 默认域名需要代理，本次验收通过本地系统代理完成。
- Home 返回 200，显示新文案「生成的是 React + TypeScript 工程」，未出现 Mock 提示；侧边栏显示「DeepSeek 已连接」。
- 新建项目输入「做一个简单的每日待办清单应用」，约 24 秒得到 Version 1；生成 11 个项目文件，React 预览可运行，neve 语义复核通过。
- 代码查看显示 React 工程与文件树，默认打开 `src/App.tsx`，共 11 个文件；线上 Vercel 函数内成功解析 React/ReactDOM 与 esbuild。
- 在预览中新增「线上验收 React 待办」，整页刷新后仍保留；无 console error / page error。
- 发布 Version 1：<https://atoms-demo-mu.vercel.app/s/uBXt5T1vA1PewC5J>。
- 用全新浏览器上下文打开公开页：应用可运行，只显示应用本身，不显示聊天、版本或源码；作者私有的「线上验收 React 待办」不可见。
- 第一个公开访客新增「公开访客 React 待办」，刷新后仍在；第二个公开访客既看不到作者数据，也看不到第一个访客的数据。
- 移动端 390px 下项目工作台的文件树与代码区域可用，无页面横向滚动；本地真实迭代 v2 与历史版本文件树读取通过。

线上 Vue 工程验收记录（2026-12-21，Vercel + Neon + 真实 DeepSeek）：

- Home 已显示 React / Vue 技术栈选择与「支持 React / Vue + TypeScript 工程」文案；项目状态与列表返回 `stack: "vue"`。
- 新建输入「做一个简洁的 Vue 周计划待办应用，支持添加、完成、删除和按状态筛选，刷新后数据仍然保留，界面清爽、适合手机和桌面。」约 24.6 秒得到 Version 1，11 个项目文件，neve 规则/编译/语义复核通过（仅 2 条 nit）。
- 线上 Chrome 中新增「线上验收 周计划待办」、标记完成并整页刷新，数据仍在；无角色 `alert`；代码查看显示 Vue 工程、11 个文件，默认打开 `src/App.vue`。
- 发布 Version 1：<https://atoms-demo-mu.vercel.app/s/8eo5773hCGmyXBIN>（200，真实 Vue 应用可运行）。
- 公开访客新增「公开访客 Vue 待办」并整页刷新后仍在；两个独立访客读取同一 KV key 互不可见。
- Vercel 函数内完成 Vue SFC → Vite build → 内联 HTML；`outputFileTracingIncludes` 追踪的 Vue/Vite 编译器依赖生效。

本次及此前浏览器走查（Chrome；功能路径使用 Mock 模式，另执行了上述真实模型 API 生成）记录：

- React 多文件：Mock 与真实 DeepSeek 的 13/11 文件工程生成、文件树切换与复制、历史版本文件树读取、预览交互与刷新持久化
- Vue 工程：Mock 与真实 DeepSeek（本地 + 线上）的 Vue SFC 生成、Vite 编译、文件树、preview 新增/完成/整页刷新持久化、版本恢复与发布
- standalone-only 运行（不依赖仓库根 `node_modules`）下 Mock 生成、React esbuild / Vue Vite 编译与预览成功
- 390px 视口下文件树、代码区域可用，页面无横向滚动
- 键盘提交空需求/有效需求；API 500 时输入保留并显示错误
- Home → 项目页自动开始 → Version 1 预览可交互
- 预览新增待办 → 刷新页面/刷新预览 → 数据仍在
- 继续对话 → Version 2 → 发布 → 更新发布同一 URL
- 公开页在全新浏览器上下文中可打开；仅显示应用，不显示聊天/项目元数据/作者数据
- 两个公开访客各自的数据互不可见；刷新保留自己的数据
- Console 捕获 `console.error`，空状态显示说明
- 停止生成（stalled stream）→ run 保持 cancelled，无新版本；重试 → 成功
- `window.atoms.storage` 的 get/set/keys/remove、缺失 key、非法 key 和超大值错误

（浏览器走查脚本属于本地验证；仓库目前没有承诺运行它的 CI 浏览器环境。）

## 已知问题与边界

- **Vercel 默认域名访问**：当前网络无法直连 Vercel 默认域名（疑似地区性 DNS/网络限制），本次线上验收通过本地系统代理完成。评审或用户网络若同样受限，请配置代理，或使用自定义域名/自托管方案；应用代码本身不依赖该代理。
- **真实 DeepSeek 已完成多次端到端冒烟（本地 + 线上，含单文件、React 多文件与 Vue SFC 版本）**：provider/编排另有假 fetch 与脚本化 provider 测试；复杂提示词的质量、耗时与失败率仍需更多回归。
- **Vercel 函数时长**：真实 React 与 Vue 生成线上均约 24s；更复杂需求（多轮修复、长输出）可能接近或超过平台函数时长上限。Mock 模式没有该问题。
- **悬挂运行**：平台超时或进程被杀导致流请求消失时，run 可能停留在 running；当前没有后台清理/自动恢复机制。通过 request signal 的取消与客户端中止已经覆盖正常路径。
- **React/Vue 工程边界**：固定 React/TypeScript + Vite（esbuild）或 Vue 3/TypeScript + Vite（`@vitejs/plugin-vue`）两套脚手架；React 只允许 React 依赖，Vue 只允许 `vue` 或相对模块，均不支持任意 npm 包、真实后端、在线编辑、Vue Router/Pinia 或多页面路由生成。新建项目时从首条需求文本识别技术栈（显式提及才用 Vue，否则默认 React），创建后固定不可切换；代码查看只读。
- **预览体积与运行时依赖**：React 19 生产运行时压缩后约 230KB，随每个版本的编译 HTML 保存在版本记录中；运行流依赖 esbuild 与 React/ReactDOM 客户端文件。Vue 运行流依赖 Vite、`@vitejs/plugin-vue`、`vue`、`@vue/compiler-sfc` 及其他 Vue 编译器包（以及 rolldown/lightningcss 等 Vite 运行时依赖）。构建配置通过 `outputFileTracingIncludes` 将这些文件纳入路由追踪，Vercel 和 standalone/Docker 都需要保留。
- **模型不确定性**：最多一次修复；如果规则/语义 QA 仍不通过，会明确失败并保留旧版本，不保存半成品。
- **长输出截断**：复杂项目需要写入完整工程源文件。系统会读取模型流的 `finish_reason=length`（以及未闭合的文件代码围栏）并将其视为截断：自动修复时要求 william 重写更紧凑但完整的版本，最终仍失败会明确提示自动修复次数和截断原因，并保留旧版本。默认输出上限为 16000 tokens；可在部署环境用 `LLM_MAX_OUTPUT_TOKENS` 调整（当前配置上限 32000）。
- **匿名工作区边界**：cookie 是 bearer 能力，不是账户；清 cookie/换设备无法恢复，不存敏感数据；公开页数据按访客 cookie 隔离。
- **Chromium DevTools 设备模拟问题**：在 Chrome DevTools 的手机模拟（`isMobile` 且 DPR > 1）下，沙箱 iframe 可能被 Chromium 以错误的 DPR 缩放（已知 Chromium 问题，例如 <https://issues.chromium.org/issues/590532657>）。这不是产品代码的缩放依赖；桌面浏览器、真实手机（建议实机检查）以及 DPR=1 的模拟不受该模拟器问题影响。本次移动布局走查使用 DPR=1 的 390px 窗口确认无横向滚动与功能可用。
- **Mock 模式不是 AI**：默认 mock 返回固定 Daylist，用于无 key 和确定性测试；README 截图与线上验收来自真实 DeepSeek，模型输出会随提示词和运行而变化。
- **发布与数据**：公开页不暴露项目元数据/聊天/未发布版本；访客之间的数据隔离是设计行为，不是 bug。

## 目录

```
src/app/                 Next.js 页面、Route Handlers、proxy、全局样式
src/components/          Home、工作台、预览、公开页、UI 基础组件
src/lib/agents/          DeepSeek / mock provider、prompts、schema、orchestrator、React/Vue 工程解析与编译
src/lib/server/          项目/运行/版本/发布/KV 的数据库与业务逻辑
src/lib/                 预览运行时、SSE、类型、环境变量、校验
drizzle/                 Drizzle 迁移
openspec/                OpenSpec 主 specs 与已归档 changes
docs/screenshots/        README 截图（线上真实 DeepSeek 运行）
docs/DELIVERY.md         交付说明（思路、取舍、完成度与后续优先级）
.github/workflows/       CI：PostgreSQL service + lint/typecheck/test/integration/build
Dockerfile               自托管生产镜像（Next.js standalone）
```

当前行为与约束见 [`openspec/specs/`](openspec/specs/)；历史变更记录见 [`openspec/changes/archive/`](openspec/changes/archive/)。

## 技术栈

Next.js 16.5.3 · React 19.3.1 · Vue 3.5.48 · Vite 8.4.4 · @vitejs/plugin-vue 6.1.2 · TypeScript（strict）· Tailwind CSS 4.3.3 · Drizzle ORM 0.45.4 · PostgreSQL 16 · Zod 4.6.7 · Radix Dialog · lucide-react · Vitest 5.1.2 · Fontsource（Inter Variable / Instrument Serif）

## 说明

- 本项目与 Atoms 没有官方关联；所有产品名、商标归其所有者。
- 生成的 React/Vue 源文件及其编译预览是模型输出，视为不可信内容：隔离、校验与限额是产品设计的一部分，不承诺生成内容达到生产级安全/交易/隐私要求。

## License

[MIT](LICENSE) © 2026 bilihuang
