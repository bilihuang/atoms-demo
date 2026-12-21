# Spec Delta

## ADDED Requirements

### Requirement: Vue 工程文件契约
当项目技术栈为 Vue 时，每次生成 SHALL 产出 Vite + Vue 3 + TypeScript 多文件工程。平台 MUST 提供固定脚手架（`package.json`、`index.html`、`vite.config.ts`、`tsconfig.json`、`src/main.ts`、运行时类型声明和 `.gitignore`）；william MUST 只输出 `src/**` 下的 `.vue`、`.ts` 或 `.css` 可编辑文件，并 MUST 包含 `src/App.vue` 和 `src/styles.css`。模型输出脚手架文件时，平台 MUST 忽略它们而不是覆盖固定脚手架。

#### Scenario: 输出完整 Vue 文件
- **WHEN** william 按文件块格式输出 Vue 源文件
- **THEN** 平台接受固定脚手架与 `src/**` 可编辑文件，拒绝路径越界的文件，并忽略试图覆盖脚手架的文件

#### Scenario: Vue 工程不满足契约
- **WHEN** 候选缺少 `src/App.vue` 或 `src/styles.css`、使用不安全路径或违反 Vue 依赖与源文件约束
- **THEN** 该候选成为阻塞 QA 问题并触发 repair

#### Scenario: 模型输出 Vue 脚手架文件
- **WHEN** william 的输出包含 `package.json`、`src/main.ts` 等固定脚手架文件
- **THEN** 平台忽略这些文件并保留平台脚手架

### Requirement: Vue 源文件约束
Vue 项目生成代码 MUST 只导入 `vue` 或相对项目模块，MUST NOT 导入 React、Vue Router、Pinia、任意其他 npm 包，也 MUST NOT 引用外部 URL、网络 API、cookie、浏览器本地存储、动态执行或 iframe。数据 MUST 通过 `window.atoms.storage` 持久化，`.vue` 的模板和脚本 MUST 接受与 `.ts`/`.tsx` 相同的安全与存储检查。

#### Scenario: Vue 导入允许范围
- **WHEN** Vue 源文件导入 `vue` 或相对模块
- **THEN** 校验通过；导入 React、Vue Router、Pinia 或其他 npm 包时成为阻塞问题

#### Scenario: Vue 数据持久化
- **WHEN** bili 的 plan 声明了数据键
- **THEN** Vue 源文件必须通过 `window.atoms.storage` 读写数据，否则成为阻塞问题

#### Scenario: Vue 安全约束
- **WHEN** `.vue` 模板或脚本使用网络 API、浏览器本地存储、cookie、动态执行、外部 URL 或 iframe
- **THEN** 候选成为阻塞 QA 问题

### Requirement: Vue 预览编译与版本保存
服务端 MUST 解析 Vue 文件块、执行路径与安全校验，并把 Vue 工程编译为自包含预览 HTML。解析、校验或编译失败 MUST 作为阻塞问题触发最多一次 william 修复；只有校验、编译和最终 neve 验收都通过的候选才能保存为新版本。保存的 Vue 版本 MUST 同时包含完整源文件映射和编译预览 HTML；失败或取消 MUST NOT 保存部分源文件。Vercel、standalone 与 Docker 运行时 MUST 能找到 Vue/Vite 编译所需依赖并完成编译。

#### Scenario: 生成并编译 Vue 工程
- **WHEN** william 输出了完整的 Vue 文件块并通过规则校验
- **THEN** 服务端把 Vue 源文件编译为自包含预览 HTML，并在最终 QA 通过后保存带源文件和编译 HTML 的不可变版本

#### Scenario: Vue 编译失败
- **WHEN** 候选无法通过 Vue 编译
- **THEN** 编译错误成为阻塞 QA 问题并触发最多一次修复；修复后仍失败时不保存新版本

#### Scenario: 线上与自托管运行时编译 Vue
- **WHEN** 构建产物运行在 Vercel 函数或 standalone/Docker 中并收到 Vue 源文件
- **THEN** 运行时可以找到 Vue 编译依赖并完成编译

## MODIFIED Requirements

### Requirement: Streaming build result
william's generation SHALL stream progress to the workspace, and a successful build MUST create a new immutable version with a sequential version number, summary, complete source file map for the project's selected stack, compiled preview HTML, parent version, and responsible role.

#### Scenario: Successful generation
- **WHEN** generation completes successfully
- **THEN** a new version is saved with its source files and compiled preview, appears as a version card in chat, and becomes the current preview version

#### Scenario: Failed or cancelled generation
- **WHEN** generation fails or is stopped before completion
- **THEN** no new version is saved and the previous current version remains available

### Requirement: Iterative versions
A follow-up request SHALL be built using the current version's source files for the project's selected stack when available (or its legacy HTML with a rebuild instruction when no framework source exists) and the project brief as context, and a successful follow-up MUST create a new version of that same stack without deleting or altering earlier versions.

#### Scenario: Modify an existing app
- **WHEN** the visitor asks to change an existing application in a follow-up message
- **THEN** the system generates a new version that applies the change and keeps the prior version in history

### Requirement: 恢复为新的当前快照
恢复历史版本时，系统 SHALL 以所选版本的内容创建一个新的当前版本快照，版本号 MUST 递增，所有已有版本 MUST 保持不变。新版本 SHALL 复用所选版本的 HTML、项目技术栈的源文件（存在时）、摘要和方案，并 MUST 将项目当前版本、摘要和 brief 更新为所选版本的内容；后续迭代 SHALL 从新版本继续。恢复 MUST NOT 改写已有版本或发布记录的 versionId；公开链接在再次发布前 MUST 继续提供原发布快照。

恢复操作 MUST 在项目有活跃生成、目标已经是当前版本、或请求来自其他工作区时被拒绝，且 MUST NOT 创建版本。成功恢复 SHALL 记录一条指向新版本的版本消息，并保留来源版本的 QA 结论。

#### Scenario: 恢复旧版本
- **WHEN** 所有者恢复一个不是当前版本的历史版本
- **THEN** 系统创建下一个编号的新版本，复制所选版本的 HTML、源文件（若有）、摘要和方案，保留旧版本，将新版本设为当前版本，并记录恢复消息

#### Scenario: 恢复请求冲突
- **WHEN** 项目存在活跃生成、目标是当前版本、或请求来自其他工作区
- **THEN** 系统拒绝恢复，且不创建新版本或改变当前版本

#### Scenario: 恢复后公开页不变
- **WHEN** 项目已有发布版本且所有者恢复另一个历史版本
- **THEN** 公开链接在所有者重新发布前继续提供原发布快照

### Requirement: React 工程文件契约
当项目技术栈为 React 时，每次生成 SHALL 产出 Vite + React + TypeScript 多文件工程。平台 MUST 提供固定脚手架（`package.json`、`index.html`、`vite.config.ts`、`tsconfig.json`、`src/main.tsx`、运行时类型声明和 `.gitignore`）。william MUST 只输出 `src/**` 下的 `.tsx`、`.ts` 或 `.css` 可编辑文件，并 MUST 包含默认导出的 `src/App.tsx` 和 `src/styles.css`；模型若输出脚手架文件，平台 MUST 忽略这些文件而不是覆盖固定脚手架。生成代码 MUST 只导入 React / React DOM 或相对模块，MUST NOT 引用任意 npm 包、外部 URL、网络 API、cookie、浏览器本地存储、动态执行或 iframe，并 MUST 通过 `window.atoms.storage` 持久化声明过的数据键。

#### Scenario: 输出完整 React 文件
- **WHEN** william 按文件块格式输出 React 源文件
- **THEN** 平台接受固定脚手架与 `src/**` 可编辑文件，拒绝路径越界的文件，并忽略试图覆盖脚手架的文件

#### Scenario: 工程不满足契约
- **WHEN** 候选缺少 `src/App.tsx` 或 `src/styles.css`、导入不支持的包、使用网络 API 或违反存储约束
- **THEN** 该候选成为阻塞 QA 问题并触发 repair

#### Scenario: 模型输出脚手架文件
- **WHEN** william 的输出包含 `package.json`、`src/main.tsx` 等固定脚手架文件
- **THEN** 平台忽略这些文件并保留平台脚手架，不把模型输出写入版本

#### Scenario: 旧版本兼容
- **WHEN** 读取上一个版本模型生成、只有 HTML 而没有源文件的版本
- **THEN** 该版本仍可预览，代码查看回退为单个 `index.html`，且恢复该版本不会伪造 React 源文件

### Requirement: React 预览编译与版本保存
当项目技术栈为 React 时，服务端 MUST 解析带路径的文件块、执行路径与安全校验，再用 esbuild 把 `src/main.tsx` 编译为自包含预览 HTML。解析、校验或编译失败 MUST 作为阻塞问题触发最多一次 william 修复；只有校验、编译和最终 neve 验收都通过的候选才能保存为新版本。保存的 React 版本 MUST 同时包含完整源文件映射和编译预览 HTML；失败或取消 MUST NOT 保存部分源文件。运行构建产物的 Vercel/standalone/Docker MUST 能找到 esbuild 与 React/ReactDOM 客户端文件。

#### Scenario: 生成并编译 React 工程
- **WHEN** william 输出了完整的 React 文件块并通过规则校验
- **THEN** 服务端把源文件编译为自包含预览 HTML，并在最终 QA 通过后保存带源文件和编译 HTML 的不可变版本

#### Scenario: 编译失败
- **WHEN** 候选无法通过 esbuild 编译
- **THEN** 编译错误成为阻塞 QA 问题并触发最多一次修复；修复后仍失败时不保存新版本

#### Scenario: 线上与自托管运行时可编译
- **WHEN** 构建产物运行在 Vercel 函数或 standalone/Docker 中并收到生成成功的 React 源文件
- **THEN** 运行时可以找到 esbuild 及 React/ReactDOM 客户端文件并完成编译
