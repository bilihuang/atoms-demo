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
william's generation SHALL stream progress to the workspace, and a successful build MUST create a new immutable version with a sequential version number, summary, HTML, parent version, and responsible role.

#### Scenario: Successful generation
- **WHEN** generation completes successfully
- **THEN** a new version is saved, appears as a version card in chat, and becomes the current preview version

#### Scenario: Failed or cancelled generation
- **WHEN** generation fails or is stopped before completion
- **THEN** no new version is saved and the previous current version remains available

### Requirement: Independent QA and bounded repair
After generation, neve MUST evaluate the candidate against the plan's acceptance criteria and runtime constraints. Blocking findings SHALL trigger at most one william repair, and the candidate MUST be delivered only after a final neve pass.

#### Scenario: QA passes
- **WHEN** neve reports no blocking findings
- **THEN** the candidate version is delivered to the workspace

#### Scenario: QA finds blocking issues
- **WHEN** neve reports one or more blocking findings
- **THEN** william receives the issue list for one repair attempt and neve rechecks the repaired candidate

#### Scenario: Repair still fails
- **WHEN** the repaired candidate still has blocking findings
- **THEN** the run ends with an error, no new version is delivered, and the previous version remains current

### Requirement: Iterative versions
A follow-up request SHALL be built using the current version and project brief as context, and a successful follow-up MUST create a new version without deleting or altering earlier versions.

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
恢复历史版本时，系统 SHALL 以所选版本的内容创建一个新的当前版本快照，版本号 MUST 递增，所有已有版本 MUST 保持不变。新版本 SHALL 复用所选版本的 HTML、摘要和方案，并 MUST 将项目当前版本、摘要和 brief 更新为所选版本的内容；后续迭代 SHALL 从新版本继续。恢复 MUST NOT 改写已有版本或发布记录的 versionId；公开链接在再次发布前 MUST 继续提供原发布快照。

恢复操作 MUST 在项目有活跃生成、目标已经是当前版本、或请求来自其他工作区时被拒绝，且 MUST NOT 创建版本。成功恢复 SHALL 记录一条指向新版本的版本消息，并保留来源版本的 QA 结论。

#### Scenario: 恢复旧版本
- **WHEN** 所有者恢复一个不是当前版本的历史版本
- **THEN** 系统创建下一个编号的新版本，复制所选版本的 HTML、摘要和方案，保留旧版本，将新版本设为当前版本，并记录恢复消息

#### Scenario: 恢复请求冲突
- **WHEN** 项目存在活跃生成、目标是当前版本、或请求来自其他工作区
- **THEN** 系统拒绝恢复，且不创建新版本或改变当前版本

#### Scenario: 恢复后公开页不变
- **WHEN** 项目已有发布版本且所有者恢复另一个历史版本
- **THEN** 公开链接在所有者重新发布前继续提供原发布快照
