# Spec Delta

## ADDED Requirements

### Requirement: 项目技术栈推断与固定
新建项目时，系统 SHALL 从用户需求文本识别明确指定的受支持技术栈（`react` 或 `vue`）；未指定时 MUST 默认 `react`。新建项目的问答界面 MUST NOT 展示技术栈选择控件。创建 API MAY 同时接受可选 `stack` 作为显式覆盖；不支持的栈值 MUST 被拒绝且 MUST NOT 创建项目。技术栈 MUST 作为项目级元数据持久化，并在项目列表、项目状态和项目工作台中显示；项目创建后，迭代、重试、恢复或后续 API 调用 MUST NOT 改变技术栈。迁移前的已有项目 MUST 继续作为 `react`。

#### Scenario: 按需求创建 Vue 项目
- **WHEN** 访客的首条需求明确要求使用 Vue 3，且创建请求没有显式 `stack`
- **THEN** 项目记录保存 `vue`，项目列表和项目状态返回 `vue`，后续生成使用 Vue 工程契约

#### Scenario: 默认 React
- **WHEN** 创建项目的需求文本没有明确指定受支持技术栈
- **THEN** 系统保存并使用 `react`

#### Scenario: 问答页不展示技术栈选择
- **WHEN** 访客打开新建项目的问答界面
- **THEN** 界面不提供技术栈选择控件，用户通过需求文本指定 React 或 Vue

#### Scenario: 显式 API 覆盖
- **WHEN** 创建请求显式提供合法的 `stack`，即使需求文本提到另一种受支持技术栈
- **THEN** 系统以显式 `stack` 为准并创建对应技术栈的项目

#### Scenario: 拒绝不支持的技术栈
- **WHEN** 创建请求提供 `react`、`vue` 以外的技术栈值
- **THEN** 请求返回校验错误且不创建项目

#### Scenario: 技术栈不可变
- **WHEN** 项目创建后进行迭代、重试、恢复或读取项目
- **THEN** 项目技术栈保持不变，后续需求中提及另一种技术栈不会自动切换，恢复出的新版本沿用所选版本的项目技术栈

#### Scenario: 旧项目兼容
- **WHEN** 迁移前已存在的项目在迁移后打开或继续迭代
- **THEN** 该项目的技术栈视为 `react`，现有版本与流程不受影响
