# Spec Delta

## Purpose

让用户在安全隔离的实时预览中直接操作生成的应用，并获得可诊断的运行信息。

## ADDED Requirements

### Requirement: Preview availability and empty state
When a project has a current version, the workspace SHALL render it as an interactive preview; before the first version it MUST show a descriptive placeholder rather than an empty iframe.

#### Scenario: Project with a version
- **WHEN** the visitor opens a project whose current version exists
- **THEN** the preview panel renders that version's application in an iframe

#### Scenario: Project without a version
- **WHEN** the visitor opens a project that has no saved version
- **THEN** the preview panel shows a placeholder explaining that a version must be generated first

### Requirement: Sandbox isolation
Generated HTML MUST execute only in an iframe whose sandbox omits same-origin and top-navigation permissions. The host MUST NOT insert generated HTML directly into its own document.

#### Scenario: Generated code attempts host access
- **WHEN** generated application code tries to read the parent document or parent cookies
- **THEN** the browser blocks the access and the host page remains unaffected

### Requirement: Restricted network egress
The preview document MUST apply a Content Security Policy that blocks external scripts, external stylesheets, network requests, and remote images; generated applications SHALL be self-contained.

#### Scenario: Generated code loads remote dependencies
- **WHEN** a generated application references an external script or performs a network request
- **THEN** the policy blocks the request and the application remains restricted to inline resources

### Requirement: Device toggle and refresh
The preview toolbar SHALL let the visitor switch between desktop and mobile widths and refresh the current version; refreshing MUST re-render the same version without deleting application data.

#### Scenario: Switch device width
- **WHEN** the visitor activates the mobile preview control
- **THEN** the preview renders inside a narrow mobile-width frame, and switching back restores the desktop frame

#### Scenario: Refresh preview
- **WHEN** the visitor refreshes the preview after the application saved data
- **THEN** the current version reloads and the saved data is still available to the application

### Requirement: Console capture
The preview runtime SHALL report console errors, warnings, and uncaught exceptions to the host, and the Console panel MUST display them with severity and message.

#### Scenario: Generated application logs errors
- **WHEN** the generated application logs a console error or throws an uncaught exception
- **THEN** the Console panel shows the error with its severity and message

#### Scenario: No errors captured
- **WHEN** the Console panel is opened before any error or warning is reported
- **THEN** the panel shows an explanatory empty state instead of blank space

### Requirement: Bridge message validation
The host MUST handle iframe messages only when they originate from the active preview window and match the expected schema; malformed or foreign messages MUST be ignored.

#### Scenario: Malformed bridge message
- **WHEN** the preview sends a message that is missing required fields or has an unknown operation
- **THEN** the host ignores it and does not alter project or application data

#### Scenario: Message from another window
- **WHEN** a message arrives from a window other than the active preview iframe
- **THEN** the host ignores it
