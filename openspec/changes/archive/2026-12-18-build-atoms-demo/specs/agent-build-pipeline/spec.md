# Spec Delta

## Purpose

让 bili、william、neve 三个角色把用户请求转成可验收的应用版本，并让过程可见、可停止、可重试、可迭代。

## ADDED Requirements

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
