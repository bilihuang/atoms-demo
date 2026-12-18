# Proposal

## Why

上一轮实现把生成产物限制为自包含单文件 HTML，虽然便于沙箱校验和版本快照，但也让代码查看只能看到一整个文档，用户无法看到 React 组件、样式和入口文件之间的工程结构。用户希望生成结果是一个 React 工程，并能按文件树查看代码。相关实现与线上/本地验证已经完成，本 change 补录对应的行为规格，避免代码与主 specs 继续漂移。

## What Changes

- 生成契约：由单文件 HTML 改为 Vite + React + TypeScript 多文件工程；平台提供固定脚手架，william 只输出 `src/**` 下的 `.tsx` / `.ts` / `.css` 源文件。
- 编译契约：服务端解析带路径的文件块，执行路径、依赖、安全和存储约束校验，再用 esbuild 把 `src/main.tsx` 编译为自包含预览 HTML；编译通过后才进入语义复核。
- 不可变版本：React 版本同时保存完整源文件映射和编译预览 HTML；旧版本只含 HTML 时保持兼容；恢复版本时一并复制源文件。
- 代码查看：预览工具栏的只读代码查看升级为文件树 + 选中文件内容，支持切换文件、行号、字符数、文件数和复制当前文件；旧 HTML 版本回退为单个 `index.html`。
- 部署与测试：构建追踪纳入 esbuild 和 React/ReactDOM 客户端文件，确保 Vercel 与 standalone/Docker 运行时可编译。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `agent-build-pipeline`: 增加 React 多文件工程生成/编译契约，调整流式结果、迭代上下文、QA 与恢复语义以包含源文件和编译产物。
- `live-preview`: 将只读代码查看从单个 HTML 文档更新为兼容旧版本的 React 项目文件树。

## Impact

- 数据：`versions` 新增可空 `files` JSONB；`versions.html` 继续保存编译后的预览 HTML，旧版本兼容。
- 服务端：版本读取/恢复、运行上下文、SSE 版本事件和项目状态都需要携带源文件；构建流程新增解析与 esbuild 编译。
- 前端：代码查看组件新增文件树和当前文件复制；预览面板传入源文件。
- 部署：依赖 esbuild，Next 配置将 React/ReactDOM 和 esbuild 追踪进运行路由。
- 测试：覆盖文件块解析/校验、esbuild 编译、版本源文件持久化/恢复、文件树交互、真实 DeepSeek 本地与线上生成。
