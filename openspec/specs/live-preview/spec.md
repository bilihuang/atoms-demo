# live-preview Specification

## Purpose
让用户在安全隔离的实时预览中直接操作生成的应用，并获得可诊断的运行信息，同时安全地查看任意版本的只读源码。

## Requirements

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

### Requirement: 只读代码查看
项目工作台 SHALL 提供只读代码查看入口，用于展示当前预览版本（当前版本或历史版本）的项目文件树和选中文件内容。React 版本 MUST 展示固定脚手架和模型生成源文件；旧 HTML 版本 MUST 回退为单个 `index.html`。源代码 MUST 以纯文本渲染，MUST NOT 被编辑或直接插入宿主文档；界面 MUST 标识正在查看的版本、显示行号、文件数和文件大小，默认打开 `src/App.tsx`（旧版本打开 `index.html`），并提供复制当前文件的能力。

#### Scenario: 查看当前版本代码
- **WHEN** 所有者从预览工具栏打开代码查看
- **THEN** 界面显示 React 工程文件树、当前版本、文件数、默认打开的 `src/App.tsx`、行号和只读标识，提供复制当前文件入口，不提供编辑控件

#### Scenario: 切换查看文件
- **WHEN** 所有者选择文件树中的另一个文件
- **THEN** 代码区域和字符数显示切换到该文件，复制操作只复制当前选中的文件

#### Scenario: 查看历史版本代码
- **WHEN** 所有者正在查看历史版本并打开代码查看
- **THEN** 界面展示该历史版本的源文件，而不是当前版本的源文件

#### Scenario: 旧 HTML 版本代码
- **WHEN** 所有者查看只有 HTML 的旧版本代码
- **THEN** 文件树只显示 `index.html`，代码内容为该版本的 HTML

#### Scenario: 代码不会进入宿主文档
- **WHEN** 代码查看展示 React 源文件或旧 HTML
- **THEN** 代码只作为文本显示，宿主文档不执行也不插入这些内容

#### Scenario: 没有版本时不可用
- **WHEN** 项目还没有任何已保存版本
- **THEN** 代码查看入口不可用
