# workspace-projects Specification

## Purpose
为没有账号的访客提供可持久化的匿名工作区，使其项目、对话、版本和应用数据能在刷新或重新打开后恢复，且不同工作区彼此隔离。

## Requirements
### Requirement: Anonymous workspace identity
The system SHALL assign a new visitor an opaque workspace identifier stored in an HttpOnly, SameSite=Lax cookie without requiring registration, and the cookie MUST NOT contain project, message, or generated-app data.

#### Scenario: First visit with no workspace cookie
- **WHEN** a browser without a workspace cookie opens the application
- **THEN** the system issues a workspace cookie and treats the browser as owner of a new empty workspace

#### Scenario: Returning visitor
- **WHEN** a browser sends an existing valid workspace cookie
- **THEN** the system keeps the same workspace and cookie instead of creating another workspace

### Requirement: Project creation from a prompt
The system SHALL create a project when a visitor submits a non-empty prompt within the configured length limit, and MUST reject empty or oversized input without creating a project.

#### Scenario: Valid prompt
- **WHEN** the visitor submits a non-empty prompt of at most 2000 characters
- **THEN** the system persists the project and its initial user message and opens the project workspace

#### Scenario: Empty or oversized prompt
- **WHEN** the visitor submits an empty prompt or one longer than the configured limit
- **THEN** the system rejects the request, shows a validation error, and keeps the entered text for correction

### Requirement: Project list and restoration
The workspace SHALL list its projects by most recently updated, and opening a project MUST restore persisted messages, version metadata, and the current preview state after a reload.

#### Scenario: Reload a project page
- **WHEN** the visitor reloads a project that has persisted messages and versions
- **THEN** the same chat content, version metadata, and latest available preview are shown again

#### Scenario: Empty project list
- **WHEN** the workspace contains no projects
- **THEN** the list area explains that there are no projects and offers the new-project prompt

### Requirement: Workspace ownership isolation
All project reads and writes MUST be scoped to the workspace identified by the request cookie, and requests for another workspace's project MUST NOT reveal or modify its content.

#### Scenario: Cross-workspace access attempt
- **WHEN** a visitor requests a project ID that belongs to a different workspace
- **THEN** the system returns a not-found or forbidden response without project data

### Requirement: Project title and summary
The system SHALL show a neutral placeholder title until planning completes, and after the first successful plan it MUST display the planned title and summary in the project list and workspace header.

#### Scenario: First plan completes
- **WHEN** planning returns a title and summary for a new project
- **THEN** the project list and workspace header show the returned title and summary
