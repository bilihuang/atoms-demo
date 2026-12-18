# agent-build-pipeline Specification

## Purpose
让 bili、william、neve 三个角色把用户请求转成可验收的应用版本，并让过程可见、可停止、可重试、可迭代。

## Requirements

### Requirement: Three-role team
The system SHALL present the build team as three roles: bili plans and defines acceptance criteria, william produces and repairs code, and neve verifies the result. Visible outputs and stored version records MUST identify the responsible role.

#### Scenario: New build run
- **WHEN** the visitor starts a build for a project
- **THEN** the workspace shows bili, william, and neve with their role responsibilities and attributes visible outputs to the corresponding role

#### Scenario: Code ownership
- **WHEN** a version is stored after a repair
- **THEN** the version record identifies william as the code author and neve only as the verifier

### Requirement: Plan before code
Before generating code, bili MUST produce a plan with a user-facing summary, implementation steps, acceptance criteria, and generated-app data keys; the plan SHALL be shown and persisted with the run.

#### Scenario: Initial request
- **WHEN** the visitor submits the first request for a project
- **THEN** a plan message appears before any code generation starts and includes steps and acceptance criteria

#### Scenario: Follow-up request
- **WHEN** the visitor submits a follow-up modification
- **THEN** the system produces a new plan that describes the requested change while retaining the existing project context

### Requirement: Streaming build result
william's generation SHALL stream progress to the workspace, and a successful build MUST create a new immutable version with a sequential version number, summary, complete React source file map, compiled preview HTML, parent version, and responsible role.

#### Scenario: Successful generation
- **WHEN** generation completes successfully
- **THEN** a new version is saved with its source files and compiled preview, appears as a version card in chat, and becomes the current preview version

#### Scenario: Failed or cancelled generation
- **WHEN** generation fails or is stopped before completion
- **THEN** no new version is saved and the previous current version remains available

### Requirement: Independent QA and bounded repair
After generation, deterministic validation and server-side compilation MUST run, followed by neve's evaluation against the plan's acceptance criteria and runtime constraints. Blocking validation, compilation, or QA findings SHALL trigger at most one william repair, and the candidate MUST be delivered only after validation, compilation, and a final neve pass.

#### Scenario: QA passes
- **WHEN** validation and compilation succeed and neve reports no blocking findings
- **THEN** the candidate version is delivered to the workspace

#### Scenario: QA finds blocking issues
- **WHEN** validation, compilation, or neve reports one or more blocking findings
- **THEN** william receives the issue list for one repair attempt and the repaired candidate is validated, compiled, and rechecked

#### Scenario: Repair still fails
- **WHEN** the repaired candidate still has blocking findings
- **THEN** the run ends with an error, no new version is delivered, and the previous version remains current

### Requirement: Iterative versions
A follow-up request SHALL be built using the current version's project source when available (or its legacy HTML with a rebuild instruction when no React source exists) and the project brief as context, and a successful follow-up MUST create a new version without deleting or altering earlier versions.

#### Scenario: Modify an existing app
- **WHEN** the visitor asks to change an existing application in a follow-up message
- **THEN** the system generates a new version that applies the change and keeps the prior version in history

### Requirement: Run visibility
The workspace SHALL stream run activity that identifies the active role, current step, planning completion, QA outcome, and terminal success or failure, including a version identifier when a version is produced.

#### Scenario: Watching a run
- **WHEN** the visitor remains on the project page during generation
- **THEN** activity updates appear while the run progresses and a terminal event reports completion or failure

### Requirement: Stop and retry
The visitor SHALL be able to stop an active run, and cancellation MUST NOT save an unfinished version. Failed or cancelled requests SHALL preserve the user message and offer retry without creating a duplicate user message.

#### Scenario: Stop generation
- **WHEN** the visitor stops an active run
- **THEN** generation stops, the run is marked cancelled, and no version is created

#### Scenario: Retry a failed run
- **WHEN** the visitor retries a failed or cancelled request
- **THEN** a new run starts from the same user message without adding another copy of that message

### Requirement: Build concurrency and quota
At most one run per project MUST be active at a time, and runs MUST be subject to a per-workspace quota. Exceeding either limit SHALL return a recoverable error.

#### Scenario: Concurrent run on one project
- **WHEN** a second run is requested while another run is active for the same project
- **THEN** the system rejects the second request with a clear error and leaves the active run untouched

#### Scenario: Workspace quota exceeded
- **WHEN** the workspace has used its allowed number of runs for the current day
- **THEN** new build requests are rejected with an explanatory error and the visitor can try again later

### Requirement: 版本历史浏览
项目所有者 SHALL 能从项目工作台打开版本历史，并获取所属项目的任意历史版本；预览历史版本 MUST NOT 改变当前版本、当前版本摘要或后续迭代基线。版本读取 MUST 按工作区隔离，未知版本或其他工作区的版本请求 MUST 返回未找到且不泄露内容。

#### Scenario: 查看旧版本不改变当前版本
- **WHEN** 所有者从版本历史中选择一个非当前版本查看
- **THEN** 预览显示该版本的 HTML，当前版本仍保持不变，版本历史同时标示当前版本和正在查看的版本

#### Scenario: 跨工作区读取版本
- **WHEN** 请求者使用另一个工作区的身份读取版本
- **THEN** 系统返回未找到，且不返回版本 HTML 或摘要

### Requirement: 查看历史版本时暂停对话
当预览版本不是当前版本时，系统 SHALL 暂停对话输入，并 MUST 提供返回当前版本和恢复所查看版本的入口。返回当前版本后对话输入 SHALL 恢复可用。

#### Scenario: 预览历史版本
- **WHEN** 所有者正在预览一个非当前版本
- **THEN** 对话输入被禁用，界面显示当前版本与正在查看的版本，并提供返回或恢复操作

#### Scenario: 返回当前版本
- **WHEN** 所有者选择返回当前版本
- **THEN** 预览回到当前版本，对话输入恢复可用

### Requirement: 恢复为新的当前快照
恢复历史版本时，系统 SHALL 以所选版本的内容创建一个新的当前版本快照，版本号 MUST 递增，所有已有版本 MUST 保持不变。新版本 SHALL 复用所选版本的 HTML、React 源文件（存在时）、摘要和方案，并 MUST 将项目当前版本、摘要和 brief 更新为所选版本的内容；后续迭代 SHALL 从新版本继续。恢复 MUST NOT 改写已有版本或发布记录的 versionId；公开链接在再次发布前 MUST 继续提供原发布快照。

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
每次生成 SHALL 产出 Vite + React + TypeScript 多文件工程。平台 MUST 提供固定脚手架（`package.json`、`index.html`、`vite.config.ts`、`tsconfig.json`、`src/main.tsx`、运行时类型声明和 `.gitignore`）。william MUST 只输出 `src/**` 下的 `.tsx`、`.ts` 或 `.css` 可编辑文件，并 MUST 包含默认导出的 `src/App.tsx` 和 `src/styles.css`；模型若输出脚手架文件，平台 MUST 忽略它们而不是覆盖固定脚手架。生成代码 MUST 只导入 React / React DOM 或相对模块，MUST NOT 引用任意 npm 包、外部 URL、网络 API、cookie、浏览器本地存储、动态执行或 iframe，并 MUST 通过 `window.atoms.storage` 持久化声明过的数据键。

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
服务端 MUST 解析带路径的文件块、执行路径与安全校验，再用 esbuild 把 `src/main.tsx` 编译为自包含预览 HTML。解析、校验或编译失败 MUST 作为阻塞问题触发最多一次 william 修复；只有校验、编译和最终 neve 验收都通过的候选才能保存为新版本。保存的 React 版本 MUST 同时包含完整源文件映射和编译预览 HTML；失败或取消 MUST NOT 保存部分源文件。运行构建产物的 Vercel/standalone/Docker MUST 能找到 esbuild 与 React/ReactDOM 客户端文件。

#### Scenario: 生成并编译 React 工程
- **WHEN** william 输出了完整的 React 文件块并通过规则校验
- **THEN** 服务端把源文件编译为自包含预览 HTML，并在最终 QA 通过后保存带源文件和编译 HTML 的不可变版本

#### Scenario: 编译失败
- **WHEN** 候选无法通过 esbuild 编译
- **THEN** 编译错误成为阻塞 QA 问题并触发最多一次修复；修复后仍失败时不保存新版本

#### Scenario: 线上与自托管运行时可编译
- **WHEN** 构建产物运行在 Vercel 函数或 standalone/Docker 中并收到生成成功的 React 源文件
- **THEN** 运行时可以找到 esbuild 及 React/ReactDOM 客户端文件并完成编译
