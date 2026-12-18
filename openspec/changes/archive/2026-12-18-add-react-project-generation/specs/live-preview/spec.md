# Spec Delta

## MODIFIED Requirements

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
