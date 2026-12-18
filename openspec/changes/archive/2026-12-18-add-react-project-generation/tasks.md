# Tasks

> 补录说明：本 change 记录的是已实现并验收的 React 多文件工程能力；以下任务在规格补录时均已完成。

## 1. 生成与持久化

- [x] 1.1 增加固定 Vite + React + TypeScript 脚手架、文件块解析、路径/依赖/安全/存储约束与 esbuild 编译。验证：`project-files.test.ts`、`project-compiler.test.ts`。
- [x] 1.2 让 `versions.files` 存储完整源文件，`versions.html` 存储编译预览；版本读取、项目状态、SSE 事件、运行上下文和恢复流程携带源文件。验证：`versions.integration.test.ts`、`use-project-session.test.ts`。
- [x] 1.3 兼容旧 HTML 版本：`files` 为空时继续使用现有预览，代码查看回退为单个 `index.html`；旧版本迭代时按方案重建为 React 工程。验证：代码查看与提示词测试、旧版本兼容逻辑。

## 2. 流水线与提示词

- [x] 2.1 将 bili/william/neve 的提示词切换为 React 工程契约、文件输出格式、离线沙箱和持久化约束。验证：`prompts.test.ts`。
- [x] 2.2 在编排器中加入文件块解析、校验、编译和编译失败后的最多一次修复；QA 事件与错误信息覆盖编译失败。验证：`orchestrator.test.ts`。
- [x] 2.3 将 Mock provider 的固定应用改为多文件 React 工程，覆盖组件、样式、类型和持久化。验证：`mock.test.ts`。

## 3. 文件树代码查看

- [x] 3.1 用目录优先的文件树替换单文档查看，支持切换文件、默认打开 `src/App.tsx`、行号、字符数、文件数和复制当前文件；旧版本回退为 `index.html`。验证：`version-ui.test.tsx`。
- [x] 3.2 在 390px 视口下验证文件树和代码区域无页面横向滚动；页面只读展示源码，不把源码插入宿主 DOM。验证：本地 Chrome 移动视口走查。

## 4. 部署、测试与验收

- [x] 4.1 将 esbuild 声明为运行依赖，并在 Next 配置中把 esbuild 外部化、把 React/ReactDOM 与 esbuild 追踪进运行路由。验证：`pnpm build`、standalone-only 运行、Vercel 线上生成。
- [x] 4.2 更新 README、交付说明、截图、环境变量（`MAX_PROJECT_CHARS`，兼容旧的 `MAX_HTML_CHARS`）和数据库迁移。验证：文档与实际配置一致。
- [x] 4.3 运行 `pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm test:integration`、`pnpm build`。验证：当前 103 个单元/组件测试（19 个文件）+ 2 个 API/数据库集成测试，全部通过。
- [x] 4.4 真实 DeepSeek 本地生成 React 工程并迭代 v2；线上 Vercel + Neon 生成 Version 1、预览交互/刷新持久化、文件树查看、发布和公开访客隔离。验证：见 README 验收记录与 `docs/screenshots/`。

## Workflow follow-up

- 将本 change 的 MODIFIED / ADDED 要求同步进 `agent-build-pipeline` 与 `live-preview` 主 specs。
- 审阅后归档本 change，并确认归档目录与主 specs 均有效。
