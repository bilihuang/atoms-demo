# Proposal

## Why

当前生成链路只支持 Vite + React + TypeScript 固定技术栈。React 与 Vue 是市场上最主要的两类前端技术栈，增加 Vue 可以让同一套规划、生成、验收、预览、版本与发布流程覆盖更多应用需求，同时不改变现有的前端沙箱边界。

本次范围严格限定为 Vue 前端技术栈：Vue 与 React 一样保留编译预览、QA、版本历史、恢复和发布。Node.js 后端、SSR/Nuxt、其他前端框架和任意依赖不在本次 change 中。

## What Changes

- 项目增加技术栈 `stack` 字段；新建项目时从首条需求文本识别显式指定的 `react` / `vue`，未指定时默认 `react`，问答页面不展示技术栈选择控件；已有项目按 React 处理，创建后技术栈不可切换。
- 新增 Vue 3 + Vite + TypeScript 固定工程脚手架，支持 `src/App.vue`、`src/main.ts`、`src/styles.css` 和 `src/**/*.vue` 组件。
- 服务端按技术栈选择编译路径；Vue 项目使用官方 Vite + Vue 插件编译成内联 HTML，继续复用现有 iframe 沙箱、CSP、`window.atoms.storage` 运行时桥与不可变版本模型。
- 校验、生成与复核提示词、Mock provider、项目状态和只读代码查看变为技术栈感知；Vue 项目只允许 Vue 和相对模块，默认代码文件为 `src/App.vue`。
- 补齐 Vue 项目创建、生成、编译、预览、迭代、恢复、发布以及现有 React 流程的回归测试和文档。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `agent-build-pipeline`: 将通用生成、迭代与恢复要求从 React-only 泛化为项目技术栈，并新增 Vue 工程文件契约和 Vue 预览编译要求。
- `live-preview`: Vue 版本的只读代码查看显示 Vue 工程文件树、Vue 技术栈标识，并默认打开 `src/App.vue`。
- `workspace-projects`: 新项目创建时接受并持久化技术栈，默认 React，创建后不可变，旧项目继续作为 React。

## Impact

- 数据：新增 `projects.stack` 字段和迁移；`versions.files` / `versions.html` 结构不变，Vue 版本同样保存源文件与编译预览。
- 运行时：生成流路由需要新增 Vue/Vite 编译依赖并纳入构建追踪；预览、CSP、存储桥、发布模型不变。
- API / UI：项目创建请求可选 `stack` 显式覆盖（Home 不发送），项目列表与项目状态返回 `stack`；问答页不展示技术栈选择，项目页与代码查看显示当前技术栈。
- 测试与文档：新增 Vue 脚手架、校验、编译、mock、API/数据库与浏览器流程测试；React 现有回归必须保持通过。
