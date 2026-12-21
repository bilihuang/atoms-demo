# Design

## Context

当前生成链路的技术栈是 React + Vite + TypeScript：脚手架、必填文件、导入白名单、服务端 esbuild 编译、提示词和代码查看都直接写死 React 约定。现有沙箱、CSP、`window.atoms.storage` 运行时桥、不可变版本与发布链路本身与技术栈无关。项目记录目前没有技术栈字段。

本次范围仅新增 Vue 前端技术栈；用户已确认 Vue 与 React 一样保留预览、QA、版本历史、恢复和发布。技术栈在新建项目时由首条需求文本识别（未指定默认 React），之后不可变；Node.js 后端、SSR/Nuxt、Vue Router/Pinia、其他框架及任意依赖不在本次范围。

## Goals / Non-Goals

**Goals:**

- 不改变 React 现有生成行为、文件结构和版本语义，同时让 Vue 成为同一套流水线的一等技术栈。
- 仅在必要边界引入最小技术栈适配层，避免复制整条生成、QA 和发布流水线。
- 复用的预览沙箱、存储桥、版本、恢复与发布；新增 Vue 服务端编译可在 Vercel 与 standalone/Docker 运行。

**Non-Goals:**

- Node.js 后端代码生成、Nuxt/SSR、Vue Router/Pinia、第三方 Vue 组件库或任意 npm 包。
- 在已有项目上切换技术栈，或让用户提交任意技术栈字符串。
- 改动现有 React 项目的展示、版本或公开链接数据。

## Decisions

### 1. 技术栈是项目级、创建时固定的元数据

- 新增 `StackId = "react" | "vue"` 与 `projects.stack`（非空，默认 `react`，数据库约束只允许这两个值）；已有项目自动视为 React。
- 项目创建 API 接受可选的 `stack` 作为显式覆盖；未提供时从首条需求文本推断，全部未指定时默认 `react`，无效值在创建项目前拒绝。`ProjectState.project`、`ProjectListItem` 和核心 API 响应带 `stack`。
- 不把技术栈复制到版本行：项目创建后不可变，所有版本继承项目技术栈；迭代、重试、恢复和发布都不接受修改技术栈的参数。后续若需要跨栈转换，应作为单独 change 引入版本级或新项目迁移语义。
- 问答页不提供技术栈选择控件：Home 只提交需求文本。创建接口做确定性关键词识别：识别需求中显式提及的 React / Vue，并按简单否定（如“不要用 Vue”）和“改成 / 换成”指向语义处理；无法唯一判断或同时混合时默认 React。该识别只发生在新项目创建，后续迭代不重新推断、不切换技术栈。
- API 仍接受可选的显式 `stack` 覆盖（供程序调用与测试）；Home 不发送。项目页和项目列表显示当前技术栈标签，但不提供切换入口。

### 2. 使用小型 Stack 描述符，不在业务流程中到处分支

- 抽出 `FrontendStack` 描述符：label、固定脚手架、可编辑文件路径规则、必填文件、入口文件、允许的裸导入、默认代码文件、提示词片段、编译器类型。
- React 描述符是当前行为的一一对应；Vue 描述符提供同等契约。文件解析、校验、编译调度、提示词、代码查看和工作台标签都读取描述符。
- 只实现本次需要的 React 与 Vue 两个描述符，不建立通用插件系统，也不预做其他栈。

### 3. Vue 工程采用 Vue 3 + Vite + TypeScript 固定脚手架

固定文件包含 `package.json`、`index.html`、`vite.config.ts`、`tsconfig.json`、`src/main.ts`、`src/atoms-runtime.d.ts`、`src/vite-env.d.ts`、`README.md` 和 `.gitignore`。模型只生成 `src/**` 下的 `.vue`、`.ts`、`.css` 文件，必须包含：

- `src/App.vue`：Vue 单文件组件，使用 `<script setup lang="ts">`，包含 `<template>`；
- `src/styles.css`：由固定 `src/main.ts` 导入的全局样式。

`src/main.ts` 使用 `createApp(App).mount("#app")` 挂载，`index.html` 的根节点为 `#app`。可选文件为 `src/components/*.vue`、`src/composables/*.ts` 和额外 CSS。脚手架与 `package.json` 的 Vue/Vite 版本在实现时固定为互相兼容的版本，不随生成项目使用 latest。生成项目的构建脚本使用 Vite 和 `vue-tsc`，与 React 脚手架一样，预览服务端编译不把完整 TypeScript 类型检查当作阻塞条件。

- Vue 版本只允许导入 `vue` 和相对模块；React、Vue Router、Pinia 及其他 npm 包都是阻塞问题。
- `.vue` 文件必须纳入安全与存储扫描，覆盖 `<script>`/`<template>` 里的网络 API、浏览器存储、cookie、动态执行、外部 URL、iframe 和 `window.atoms.storage` 检查。
- 不再用 React 的默认导出或 `src/App.tsx` 规则校验 Vue；要求 `src/App.vue`（含模板与 `<script setup lang="ts">`）和 `src/styles.css`。
- 数据仍通过 `window.atoms.storage` 持久化，运行时桥、CSP、沙箱 iframe 和 `src/atoms-runtime.d.ts` 不改变。

### 4. Vue 编译使用官方 Vue Vite 插件，服务端输出仍是内联 HTML

- React 继续使用当前 esbuild 编译路径。
- Vue 使用 Vite 的编程式 build + `@vitejs/plugin-vue` 处理 SFC、`<script setup>`、组件导入和 scoped CSS；在临时目录构建，设置单文件 IIFE JS、禁用代码分割和外部资源，再把 JS/CSS 内联到 HTML。
- 不自行实现 Vue SFC 编译器，避免重复覆盖模板、scoped CSS 和 `<script setup>` 的边界情况。
- 使用当前服务端侧的 Vite/Vue 依赖，而不是从生成项目执行 `npm install`。需要把 Vue、Vue 插件和 Vite 的运行依赖加入 `serverExternalPackages`/`outputFileTracingIncludes`；编译错误映射为阻塞的 QA 问题，走现有一轮修复与最终 QA 流程。
- 预览仍经过现有 `composePreviewDocument`、CSP 和运行时注入，不增加新服务或网络策略。
- 如果 Vite 在 Vercel 函数打包中体积或冷启动不可接受，先缩小追踪范围；只有必要时才评估 `@vue/compiler-sfc` + esbuild 的自定义编译适配，作为实现替换，不改变对外契约。

### 5. 流水线、提示词和 Mock 以技术栈为参数

- `RunExecutionContext` 与 `PipelineInput` 增加 `stack`，bili 的规划约束、william 的构建/修复提示词和 neve 的复核提示词按技术栈选择契约。
- 公共安全约束、文件块格式、QA 和修复规则共用；只注入 Vue 特有的脚手架、导入、SFC 与响应式检查，避免复制整套提示词。
- Mock provider 接受 stack，并输出同结构的确定性 Vue 示例工程；保证 `LLM_MODE=mock` 可以完整演示 Vue 创建、编译、预览、迭代、版本和发布。
- QA 仍最多自动修复 1 轮；Vue 编译失败和静态契约错误都进入同一套失败详情与重试流程。

### 6. 代码查看与版本/发布复用

- `CodeView` 接收项目技术栈，显示 “React 工程”或 “Vue 工程”，默认文件分别 `src/App.tsx` / `src/App.vue`；旧 HTML 版本继续回退单个 `index.html`。
- 版本继续保存完整 `files` 与编译后的 `html`；恢复复制源文件与 HTML，发布只固定版本 ID，Vue 版本的发布/访客数据隔离无需新协议。
- 版本查看/恢复/发布请求不带技术栈参数；它们从项目读取栈并由描述符处理显示。

## Risks / Trade-offs

- **Vite 编译在 serverless 环境的依赖体积、冷启动和模块追踪** → 在实现阶段做 standalone 与 Vercel 打包验证；必要时收窄依赖追踪，或退回 compiler-sfc + esbuild 适配。发布前必须有真实函数内编译验证。
- **模型混入 React 写法或 Options API** → Vue 专属提示词、校验、复核清单与真实模型回归；以编译错误给出可修复的阻塞问题。
- **`.vue` 扫描缺口导致绕过现有安全规则** → 安全扫描覆盖模板和脚本并新增回归测试；继续使用相同 CSP 和 iframe sandbox 作为最后防线。
- **技术栈适配层过度抽象或 React 回归** → 描述符只含本次需要字段；保留 React 现有测试，并新增 React 输出回归断言。
- **一个项目只能使用一种技术栈** → 用户已确认；不提供中途切换，避免版本语义和旧发布链接迁移复杂度。
- **已有项目迁移风险** → `stack` 有 `NOT NULL DEFAULT 'react'`，旧项目保持 React；迁移可与旧代码并行部署，回滚代码不需要删除该列。

## Migration Plan

1. 增加向后兼容的 `projects.stack` 迁移（默认 `react` 并带值约束），先应用到测试库与 Neon。
2. 部署带描述符、Vue 编译依赖与构建追踪的应用代码；旧项目和新项目默认仍为 React。
3. 启用需求文本中的 Vue 识别与 Vue 编译链路；用 mock 与真实 DeepSeek 跑通 Vue 预览、迭代、恢复、发布。
4. 冒烟通过后更新 README/DELIVERY 的技术栈说明。回滚时先关闭/回退新栈入口，数据列保留，不修改已有 React 版本。

## Open Questions

无。范围已在实现前确认：Vue 与 React 同级保留预览、QA、版本和发布，技术栈创建后不可变。
