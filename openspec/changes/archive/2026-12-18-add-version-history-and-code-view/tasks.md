# Tasks

> 补录说明：本 change 记录的是已实现并验收的 P1-B 行为，以下任务在规格补录时均已完成；本次不新增实现代码。

## 1. 版本服务与 API

- [x] 1.1 实现工作区约束下的版本读取与恢复服务：历史版本按需读取、恢复在项目行锁内计算下一个版本号并复制来源内容。验证：`versions.integration.test.ts` 在真实 PostgreSQL 上验证读取、恢复和工作区隔离。
- [x] 1.2 实现 `GET /api/projects/[id]/versions/[versionId]` 与 `POST /api/projects/[id]/versions/[versionId]/restore`，拒绝活跃生成、当前版本和跨工作区请求。验证：API/数据库集成测试覆盖成功、404 隔离与发布快照边界；冲突分支由服务端项目行锁与活跃运行查询保护。
- [x] 1.3 恢复时更新项目当前版本、摘要与 brief，写入恢复消息并保留来源版本及 QA 结论，不修改 publication。验证：集成测试断言新当前版本、版本列表、brief、恢复消息和公开页仍服务旧发布快照。

## 2. 客户端版本体验

- [x] 2.1 扩展会话 hook：保存版本列表、按需加载历史版本 HTML、维护当前预览版本，并在刷新或新版本到达时回到当前版本。验证：`use-project-session.test.ts` 覆盖历史切换、返回当前与恢复；`pnpm typecheck` 通过。
- [x] 2.2 实现版本历史对话框：展示版本列表、当前/正在查看标记，并提供查看与恢复操作及加载/错误状态。验证：`version-ui.test.tsx` 覆盖对话框查看与恢复回调。
- [x] 2.3 查看非当前版本时锁定 composer，并在提示条中提供返回当前版本或恢复操作；版本卡与新版本消息显示正确状态。验证：桌面与移动端 Chrome 走查覆盖锁定、返回和恢复流程。

## 3. 只读代码查看

- [x] 3.1 实现只读代码查看组件：显示版本号、字符数、行号、复制入口和只读标识，源码只作为文本渲染。验证：`version-ui.test.tsx` 覆盖只读区域和复制；代码不会插入宿主 DOM。
- [x] 3.2 在预览工具栏增加代码/预览切换，使代码对应当前预览的历史版本或当前版本，无版本时不可用。验证：本地桌面与移动端走查覆盖当前版本、历史版本代码查看和无版本状态。

## 4. 验证与文档

- [x] 4.1 运行 `pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm test:integration`、`pnpm build`，验证全部通过。验证：当前为 99 个单元/组件测试与 2 个 API/数据库集成测试。
- [x] 4.2 在真实浏览器中走查版本历史、返回当前版本、恢复新快照和代码查看，并在线验证包含历史版本的样例项目。验证：操作、数据状态和页面无 console/page error 的记录见 `README.md`。
- [x] 4.3 更新 README 的版本历史、只读代码与部署验收说明；CI 在临时 PostgreSQL 服务上运行集成测试。验证：README 命令与 `.github/workflows/ci.yml` 一致。

## Workflow follow-up

- 将本 change 的 ADDED 要求同步进 `agent-build-pipeline` 与 `live-preview` 主 specs。
- 审阅后归档本 change，并确认归档目录与主 specs 均有效。
