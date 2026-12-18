# Spec Delta

## ADDED Requirements

### Requirement: 只读代码查看
项目工作台 SHALL 提供只读代码查看入口，用于展示当前预览版本（当前版本或历史版本）的完整 HTML。源代码 MUST 以纯文本渲染，MUST NOT 被编辑或直接插入宿主文档；界面 MUST 标识正在查看的版本、显示行号，并提供复制完整 HTML 的能力。

#### Scenario: 查看当前版本代码
- **WHEN** 所有者从预览工具栏打开代码查看
- **THEN** 界面显示当前预览版本的完整 HTML、版本号、行号和只读标识，提供复制入口，不提供编辑控件

#### Scenario: 查看历史版本代码
- **WHEN** 所有者正在查看历史版本并打开代码查看
- **THEN** 界面展示该历史版本的 HTML，而不是当前版本的 HTML

#### Scenario: 代码不会进入宿主文档
- **WHEN** 代码查看展示生成 HTML
- **THEN** HTML 只作为文本显示，宿主文档不执行也不插入这些内容

#### Scenario: 没有版本时不可用
- **WHEN** 项目还没有任何已保存版本
- **THEN** 代码查看入口不可用
