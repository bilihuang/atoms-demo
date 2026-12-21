# Tasks

## 1. 技术栈数据模型与创建流程

- [x] 1.1 新增 `StackId` 类型、`projects.stack` 字段及迁移（非空、默认 `react`、值只允许 `react`/`vue`）；验证：迁移在测试 PostgreSQL 上通过，旧项目记录读为 `react`，typecheck 通过。
- [x] 1.2 扩展项目创建校验、API 与服务：接受可选 `stack` 显式覆盖；未提供时从首条需求文本识别 React/Vue，默认 React，拒绝不支持的值；项目列表与项目状态返回 `stack`；验证：推断单测覆盖指定/否定/混合，API/数据库集成覆盖推断 Vue、默认 React、显式覆盖、非法值和旧项目兼容。
- [x] 1.3 移除问答页技术栈选择控件，Home 只提交需求文本；项目列表与项目页显示技术栈，确认不提供切换入口；验证：组件测试覆盖无选择器、只提交 prompt、最近项目标签显示。

## 2. 技术栈描述符与 Vue 脚手架

- [x] 2.1 从 React 固定脚手架、必填文件、可编辑扩展名、入口、默认代码文件和导入白名单中抽出最小 `FrontendStack` 描述符，React 描述符保持当前输出完全一致；验证：现有 React 脚手架、解析与编译测试全部通过。
- [x] 2.2 新增 Vue 固定脚手架（`package.json`、`index.html`、`vite.config.ts`、`tsconfig.json`、`src/main.ts`、`src/App.vue` 约定、`src/styles.css`、运行时类型声明等）并固定兼容版本；验证：脚手架单元测试断言根节点 `#app`、`createApp(App).mount("#app")`、Vue 依赖与入口路径。
- [x] 2.3 将 `src/**` 路径校验、必填文件、默认代码文件和文件块解析改为技术栈感知；Vue 允许 `.vue`/`.ts`/`.css`，要求 `src/App.vue` 与 `src/styles.css`，`App.vue` 检查模板与 `<script setup lang="ts">`；验证：Vue 解析/契约测试覆盖缺文件、非法扩展名、越界路径与脚手架覆盖。
- [x] 2.4 扩展安全与存储扫描覆盖 `.vue` 模板和脚本（网络 API、浏览器存储、cookie、动态执行、外部 URL、iframe、`window.atoms.storage`），并补充 Vue 安全回归；验证：`.vue` 违规样本被阻塞，合法 Vue 样本通过。

## 3. Vue 编译与运行时

- [x] 3.1 将 Vue、Vue 官方 Vite 插件与运行时 Vite 依赖加入项目依赖，并让 `compileProject` 按 stack 调度：React 走现有 esbuild，Vue 走编程式 Vite build + `@vitejs/plugin-vue`，输出内联 JS/CSS 的 HTML；验证：编译单元测试能编译包含 SFC、`<script setup>` 和 scoped CSS 的 Vue 工程。
- [x] 3.2 将稳定错误映射为编译 QA 问题，覆盖模板语法、缺失导入和 SFC 解析错误；验证：编译失败单测与编排器修复路径测试。
- [x] 3.3 在 Next 配置中把 Vue/Vite 编译依赖纳入 server external 与 `/api/runs/**` 的函数追踪；验证：`pnpm build` 且 standalone 与 Vercel 运行路由中能找到依赖并成功编译 Vue。

## 4. 提示词、QA 与 Mock

- [x] 4.1 将 `RunExecutionContext`、`PipelineInput` 和 prompt builder 增加 `stack`；共用安全契约，按 stack 注入 React 或 Vue 脚手架、导入白名单与复核清单；验证：提示词测试断言 Vue prompt 含 SFC、`vue` 导入和 `window.atoms.storage`，React prompt 保持原约束。
- [x] 4.2 让 Mock provider 按 stack 输出确定性的 Vue 工程并补齐 Vue mock 测试；验证：`LLM_MODE=mock` 下创建 Vue 项目能生成、编译、预览、迭代、保存/恢复版本和发布。

## 5. 代码查看与完整流程

- [x] 5.1 CodeView 接收 `stack`：Vue 显示“Vue 工程”并默认打开 `src/App.vue`，React 保持 `src/App.tsx`，旧 HTML 回退 `index.html`；验证：组件测试覆盖三种显示与文件切换/复制。
- [x] 5.2 贯通 Vue 版本的创建、状态读取、历史版本、恢复与发布：版本仍存 `files + html`，恢复复制 Vue 源文件，发布页显示 Vue 编译结果；验证：集成测试与浏览器走查覆盖全流程及访客数据隔离。

## 6. 回归、实现验收与文档

- [x] 6.1 运行 `pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm test:integration`、`pnpm build`，React 既有回归必须全部通过；验证：命令输出与 CI。
- [x] 6.2 用真实 DeepSeek 生成一个 Vue 项目，验证预览可交互、`window.atoms.storage` 持久化、迭代、历史版本代码树、恢复为新版本和发布；再用 React 项目做回归；验证：本地与 Neon 记录、浏览器走查结果。
- [x] 6.3 更新 README / 交付说明中的技术栈、Vue 限制和验证记录，不加入 Node.js 或其他技术栈内容；验证：文档只描述已交付的 Vue 范围，并与实际 UI/配置一致。
- [x] 6.4 将 `projects.stack` 迁移应用到测试库和 Neon，部署后验证生产构建追踪与 Vue 项目端到端成功；验证：线上服务端编译成功、公开页 200。

## Workflow follow-up

- 实现并验证完成后同步主 specs（`agent-build-pipeline`、`live-preview`、`workspace-projects`），审阅后归档本 change。
- 在真实实现和验收前，不修改现有 React 项目数据或现有版本快照。
