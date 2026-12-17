# Tasks

## 1. 基础工程与数据层

- [x] 1.1 安装运行时依赖（Drizzle、PostgreSQL 驱动、Zod、Radix 原语、lucide-react、随包字体）与开发依赖（drizzle-kit、Vitest）。验证：`pnpm install` 成功且 `pnpm build` 通过。
- [x] 1.2 增加服务端环境变量读取与校验模块，提交只含占位符的 `.env.example`（`DATABASE_URL`、DeepSeek 配置、配额参数），确保缺失模型 key 时可落入 mock 模式。验证：环境配置单测覆盖必填/默认值/mock 回退，仓库无真实密钥。
- [x] 1.3 增加 Docker Compose PostgreSQL 与 Drizzle 配置、生成首个迁移并执行。验证：`docker compose up -d` 后 `pnpm db:migrate` 创建全部表；重复执行/迁移状态可检查。
- [x] 1.4 增加 `typecheck`、`test`、`db:generate`、`db:migrate` 等脚本与 Vitest 配置。验证：新脚本执行成功，且 `.env.local`、数据库文件与构建产物被忽略。

## 2. 匿名工作区与项目持久化

- [x] 2.1 定义全部 Drizzle 表：workspaces、projects、messages、runs、versions、app_kv、publications，包含唯一约束与索引（项目版本号、publication slug、KV 主键、运行状态查询）。验证：迁移差异符合 design.md 的表结构说明。
- [x] 2.2 增加 `proxy.ts` 匿名工作区 cookie（HttpOnly、SameSite=Lax、生产 Secure）以及服务端工作区读取/按需创建工作区的 helper。验证：首次访问响应含 Set-Cookie，同一浏览器再次请求使用同一 ID，Server Component 首次请求也能读到 ID。
- [x] 2.3 实现工作区所有权查询 helper 与项目创建/列表 API 校验（prompt 非空、≤2000 字符、跨工作区访问不可见）。验证：单测覆盖边界输入与所有权映射；手工请求确认跨工作区项目返回不存在。
- [x] 2.4 实现「创建项目 + 初始用户消息 + queued run」的事务化流程，以及首次规划后标题/摘要/brief 更新。验证：集成脚本检查事务后项目、消息、run 行一致，刷新项目页可恢复。
- [x] 2.5 实现项目恢复查询：按 workspace 读取项目、消息、当前版本、运行状态与 publication 摘要，供 Home 与项目页首次渲染使用。验证：刷新后聊天、版本元数据与预览版本一致。

## 3. Agent 编排与模型接入

- [x] 3.1 定义模型 provider 接口与 DeepSeek 实现（JSON 调用、流式 HTML 调用、超时、取消、有限重试）；模型/key 仅从服务端环境变量读取。验证：用假 fetch 的单测覆盖成功、流式增量、超时、取消与错误格式。
- [x] 3.2 实现确定性 mock provider，提供固定规划与小型 Todo 应用（使用 `window.atoms.storage`），并在 UI 标记 mock 模式。验证：mock 单测输出稳定；无 key 时项目主流程可跑通。
- [x] 3.3 编写 bili 规划、william 实现/修复、neve 复核的 prompt 构造函数及 Zod schema（title、summary、planSteps、acceptance、dataKeys、QA verdict/issues）。验证：单测校验字段与迭代上下文注入，非法输出被拒绝。
- [x] 3.4 实现 HTML 提取与规范化（去 markdown fence、截取文档、检查结构/大小/禁止外部资源/存储契约），以及 CSP + runtime 组合纯函数。验证：单测覆盖带解释文字、fence、缺标签、超大文档、违规外链与正常文档。
- [x] 3.5 实现 neve QA 阶段：规则检查 + 可选轻量语义复核（JSON verdict/issues），blocking issue 触发最多一次 william 修复并复检。验证：mock 场景覆盖直接通过、修复后通过、修复后仍失败；失败不产生版本。
- [x] 3.6 实现 bili/william/neve 统一编排入口，返回结构化运行事件并保存规划消息/版本；测试环境可注入 mock provider。验证：编排单测验证事件顺序与角色归属，以及失败/取消路径不写版本。

## 4. 运行生命周期、SSE 与配额

- [x] 4.1 实现项目级运行创建 API：校验归属、检查单项目活跃运行、检查工作区每日配额、写入用户消息与 queued run，并发/配额错误可解释。验证：单测/集成请求覆盖正常、重复活跃、超配额、无效输入。
- [x] 4.2 实现 `POST /api/runs/[id]/stream` 原子领取 queued run 并返回 SSE；输出 step、plan、progress、qa、message、version、completed/failed 事件；仅终态成功时写版本并更新 currentVersionId。验证：事件顺序、状态转换与数据库终态一致；非领取者收到冲突响应。
- [x] 4.3 实现取消与中断：监听 request.signal、中止上游模型、标记 cancelled、保留用户消息与旧版本、不保存半成品。验证：取消测试/手工中止后无新版本，run 状态为 cancelled。
- [x] 4.4 实现重试 API：复用失败/取消 run 对应的 user message 创建新 queued run，不复制用户消息。验证：重试后消息数量不变，版本历史不变，下一次成功后产生新版本。
- [x] 4.5 定义并导出前后端共享的事件/项目状态类型；客户端流解析器支持分块边界与错误帧。验证：单元测试覆盖跨 chunk 拆分、非法 JSON、服务端错误事件。

## 5. Home、项目工作台与实时聊天体验

- [x] 5.1 建立设计 token、字体、全局样式、应用 shell、三角色头像与角色标签；不引入外部运行时资源。验证：`pnpm build` 通过，首屏无外部网络请求，视觉在桌面/移动断点可用。
- [x] 5.2 实现 Home：匿名工作区说明、标题/示例提示词、项目创建表单与客户端校验、项目列表与空/错/加载状态。验证：键盘可提交；错误保留输入；空列表显示引导文案。
- [x] 5.3 实现项目工作台双栏布局（Chat + Preview）、消息列表、bili 规划卡、william 版本卡、neve 验收状态、角色标识、移动端 Chat/Preview 切换与侧边栏抽屉。验证：390px 与桌面宽度无整页横向滚动；焦点顺序可用。
- [x] 5.4 实现运行事件的客户端状态机/hook：创建 run、读取流、显示步骤、停止、失败/取消后重试、完成刷新；composer 在运行中禁用并显示停止入口。验证：状态机单测覆盖事件序列与终态；页面刷新后从持久化状态恢复。
- [x] 5.5 补齐四态、对话框焦点回收、图标按钮可访问名称、表单 label、live region、`prefers-reduced-motion` 与错误提示文案。验证：键盘走通新建/进入/停止/重试路径；自动化 a11y 检查或人工键盘测试记录。

## 6. 沙箱预览、运行时与数据桥

- [x] 6.1 实现 `composePreviewDocument`：注入 CSP meta、运行时脚本与防逃逸配置，iframe 使用 `sandbox="allow-scripts allow-forms"` 且不直接渲染生成 HTML 到宿主。验证：单测检查 CSP 与 runtime 顺序；手工确认 iframe 无 same-origin。
- [x] 6.2 实现注入 runtime：在应用脚本前暴露 `window.atoms.storage`（get/set/remove/keys Promise API），并捕获 console.error/warn、错误与未处理 rejection 通过 postMessage 上报。验证：runtime 单测/浏览器手测确认 get 缺失返回 null、set/get 往返、错误上报可见。
- [x] 6.3 实现宿主桥：校验消息来源为当前 iframe、Zod 校验 payload、请求-响应关联、超时；实现桌面/移动切换、刷新与 Console 面板。验证：伪造来源/非法 payload 被忽略；Console 显示错误且刷新后仍可用。
- [x] 6.4 实现项目 KV API（GET/PUT/DELETE）与命名空间、key/值大小、key 数量限制；仅工作区所有者可访问。验证：单测/集成请求覆盖读写、越权、超限、非法 JSON，错误不破坏已有数据。
- [ ] 6.5 在生成契约与 mock/真实模型联调中验证生成应用使用 `window.atoms.storage`，刷新预览/重开项目后数据仍在。验证：mock 应用手工走查；真实 DeepSeek 完成后记录提示词与结果（不提交 key）。

## 7. 发布/分享与公开访问

- [x] 7.1 实现发布 API：为项目生成/复用一个不可猜测的 slug，将 publication 指向当前版本；重复发布更新同一 URL；校验所有权。验证：请求测试覆盖首次发布、更新发布、无版本时不可发布、跨工作区拒绝。
- [x] 7.2 实现公开页 `/s/[slug]`：未登录可访问，仅加载已发布版本，复用同一 CSP/iframe/运行时/存储桥，不暴露聊天、未发布版本或作者数据。验证：公开页在不带工作区 cookie 的新浏览器可运行；未知 slug 返回 404。
- [x] 7.3 实现公开页 KV API：按 `public:<slug>:<visitorWorkspaceId>` 隔离并按访客 cookie 识别，刷新持久化。验证：两个匿名访客的读写互不可见；公开数据不出现在作者预览 namespace。
- [x] 7.4 在工作台实现发布入口与 publication 状态（当前版本 vs 已发布版本、复制链接、更新发布）；编辑后未发布时有明确提示。验证：迭代后公开页仍为旧版本，重新发布后同一 URL 更新且旧访客数据保留（schema 兼容时）。

## 8. 交付质量与上线

- [x] 8.1 完成 README：产品定位、功能/未完成项、Agent 角色设计、架构与数据模型、单文件取舍、运行/部署步骤、环境变量、演示脚本、已知边界与后续优先级；修正所有过期脚本/命令。验证：按 README 从干净环境安装、迁移、运行、测试可复现。
- [x] 8.2 做一次安全自查：仓库无密钥/本机路径，生成 HTML 隔离、CSP、postMessage 校验、KV 鉴权、限流与配额、错误响应不泄露堆栈/环境变量。验证：`git grep` 无真实 key；相关单测通过；手工检查响应头与 iframe。
- [x] 8.3 补齐关键纯逻辑与边界测试，确保测试不依赖真实模型或开发者本机文件；运行 mock provider 的集成流程。验证：`pnpm test` 全绿，测试中无真实 API key 或外网调用。
- [x] 8.4 执行质量门禁：`pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm build` 全部通过；检查仓库状态无未预期产物。验证：四条命令的最终退出码为 0。
- [ ] 8.5 准备部署：创建 Neon 数据库、运行迁移、在 Vercel 配置环境变量并部署；配置真实 DeepSeek key（由用户写入，不进仓库）。验证：仓库连接部署成功并得到可访问 URL。
- [ ] 8.6 线上验收：新浏览器打开链接 → 新建项目 → 规划 → 生成 → 预览交互 → 刷新/重开数据保留 → 迭代 → 发布 → 无痕访问公开页 → 刷新后访客数据保留；记录结果。验证：完整走通并记录真实 URL 与已知问题。
- [ ] 8.7 将代码推送到 public 仓库 `bilihuang/atoms-demo`，确认默认分支、README 链接和远端状态；如需本机 SSH 公钥，先完成 GitHub 授权。验证：`git ls-remote` 与 GitHub 页面均显示提交；仓库 public。

## Workflow follow-up

- 运行 `openspec validate build-atoms-demo --strict`，确认实现与规格、设计、任务保持一致。
- 评审通过后归档 change（`openspec archive build-atoms-demo`），并同步 specs。
