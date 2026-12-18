# Design

## 架构

1. **固定脚手架**：平台提供 `package.json`、`index.html`、`vite.config.ts`、`tsconfig.json`、`src/main.tsx`、类型声明和 `.gitignore`；模型只产出 `src/App.tsx`、`src/styles.css` 及可选的 `src/**` 文件。
2. **输出契约**：william 以 `### FILE: <path>` + 代码围栏输出每个可编辑文件。解析器容忍缺少 `FILE:` 的路径标题和整段外层围栏，但会把未闭合围栏视为截断。
3. **确定性校验**：拦截越界路径、覆盖脚手架、缺少入口/样式、非 React 依赖、网络 API、浏览器存储、cookie、动态执行、外部 URL 和 iframe；声明了数据键时必须使用 `window.atoms.storage`。
4. **编译**：在临时目录写入源文件，用 esbuild（`format: iife`、`jsx: automatic`、`minify`、`charset: utf8`）打包 `src/main.tsx`，将 JS/CSS 内联进预览 HTML。编译错误以阻塞 QA 问题返回，并触发最多一次修复。
5. **持久化**：`versions.files` 保存完整源文件映射，`versions.html` 保存编译后的预览 HTML；旧行 `files` 为 null。恢复历史版本时两者一起复制。公开页只读取 `html`。
6. **编译依赖**：`esbuild` 在服务端通过 `serverExternalPackages` 保持外部依赖；`outputFileTracingIncludes` 将 React/ReactDOM、scheduler 和 esbuild 平台包纳入运行路由追踪。
7. **文件树**：代码查看按路径生成目录优先的树；React 版本显示脚手架和生成源文件，旧版本回退为单个 `index.html`；默认打开 `src/App.tsx`，复制动作作用于当前文件。

## 兼容性

- 旧版本继续使用已有 HTML 预览，代码查看回退为单文件。
- 后续迭代优先消费当前版本的源文件；如果源文件为 null，则提示 william 按方案把旧应用重建为 React 工程。
- 发布快照仍只保存版本 ID；本轮不改变公开页的隔离模型。

## 测试与限制

- 单元测试覆盖解析、校验、编译、Mock/脚本 provider 和文件树；集成测试覆盖源文件持久化与恢复复制。
- 生成代码只允许 React 和相对模块，不承诺任意 npm 依赖、真实后端或 TypeScript 编译型检查；预览使用 esbuild 打包，不运行 tsc 类型检查。Gzip 前的 React 运行时约 230KB，会随版本 HTML 存储并进入项目初始数据。
