# Spec Delta

## ADDED Requirements

### Requirement: 项目技术栈选择与固定
创建项目时，API SHALL 接受可选技术栈值 `react` 或 `vue`；未提供时 MUST 默认 `react`。无效值 MUST 被拒绝且 MUST NOT 创建项目。技术栈 MUST 作为项目级元数据持久化，并在项目列表、项目状态和项目工作台中显示；项目创建后，迭代、重试、恢复或后续 API 调用 MUST NOT 改变技术栈。迁移前的已有项目 MUST 继续作为 `react`。

#### Scenario: 创建 Vue 项目
- **WHEN** 访客创建项目时选择 `vue`
- **THEN** 项目记录保存 `vue`，项目列表和项目状态返回 `vue`，后续生成使用 Vue 工程契约

#### Scenario: 默认 React
- **WHEN** 创建项目的请求没有提供技术栈
- **THEN** 系统保存并使用 `react`

#### Scenario: 拒绝不支持的技术栈
- **WHEN** 创建请求提供 `react`、`vue` 以外的技术栈值
- **THEN** 请求返回校验错误且不创建项目

#### Scenario: 技术栈不可变
- **WHEN** 项目创建后进行迭代、重试、恢复或读取项目
- **THEN** 项目技术栈保持不变，恢复出的新版本沿用所选版本的项目技术栈

#### Scenario: 旧项目兼容
- **WHEN** 迁移前已存在的项目在迁移后打开或继续迭代
- **THEN** 该项目的技术栈视为 `react`，现有版本与流程不受影响
