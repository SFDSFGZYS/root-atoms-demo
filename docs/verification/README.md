# Mica 任务验证记录

本目录用于保存每个实施任务的可复核验证证据。验证分为四层：

1. **自动化测试**：lint、类型检查、单元测试、生产构建。
2. **数据库验证**：Supabase Table Editor、迁移结构测试和 `pnpm db:smoke`。
3. **接口验证**：浏览器或 HTTP 客户端访问 `/api/...`，记录状态码和 JSON。
4. **界面验证**：Playwright 截图，覆盖 `1280x800`；布局任务额外覆盖 `1440x900`。

纯后端任务没有独立界面时，以自动化测试、数据库记录和接口响应作为验证证据，不虚构界面截图。

## 截图规范

- 保存路径：`docs/verification/screenshots/task-XX-<名称>.png`
- 文件名使用英文和连字符，例如 `task-05-projects-api.png`
- 必须使用测试数据，不得包含 API Key、Cookie、访客令牌或完整用户提示词
- 截图前确认浏览器开发者工具中没有暴露密钥
- 涉及Cookie 的截图只显示 Cookie 名称和属性，不显示值

## 当前任务记录

| 任务 | 验证方式 | 结果 | 证据 |
| --- | --- | --- | --- |
| 任务 1：脚手架与工程基线 | lint、类型检查、测试、构建、占位页截图 | 通过 | [截图](screenshots/task-01-home-1280x800.png) |
| 任务 2：共享契约与错误模型 | 契约测试、lint、类型检查 | 通过 | 24 个契约测试 |
| 任务 3：数据库迁移与 Supabase 客户端 | 迁移结构测试、真实数据库冒烟、残留数据检查 | 通过 | 8 个测试；冒烟通过；残留 0 |
| 任务 4：访客会话与限流 | 访客 hash、Cookie、额度测试、lint、类型检查 | 通过 | 13 个测试；Cookie/接口截图已在任务 5 补充 |
| 任务 5：项目 API | 访客隔离、服务、Route Handler、真实 API 截图、Cookie 属性检查 | 通过 | [健康检查](screenshots/task-05-health.png)、[空项目列表](screenshots/task-05-projects-empty.png)、[项目列表](screenshots/task-05-projects-list.png)、[项目详情](screenshots/task-05-project-detail.png)、[访客隔离 404](screenshots/task-05-project-isolation-404.png) |
| 任务 6：DeepSeek 客户端与 JSON 解析 | 模拟 fetch、JSON 解析、超时与重试测试 | 通过 | 任务 6 覆盖非法 JSON、超时和 500 重试；任务 11 增加非法 JSON 重试与解析说明文字兼容 |
| 任务 7：Agent 阶段与提示词 | 四阶段 schema、提示词、模拟 chat 测试 | 通过 | 11 个测试；覆盖 Lead、Architect、Engineer、Reviewer |
| 任务 8：生成物校验与预览组装 | 校验器、预览组装、沙箱常量测试 | 通过 | 18 个测试；覆盖外部资源、语法错误、大小限制和 CSP |
| 任务 9：运行管线与流式 API | 管线、NDJSON、运行和回退 Route Handler 测试 | 通过 | 13 个测试；覆盖修复、失败不保存版本和流式输出 |
| 任务 10：桌面工作台 UI | NDJSON、组件、布局、真实浏览器截图 | 通过 | [空状态](screenshots/task-10-workbench-empty-1280x800.png)、[预览](screenshots/task-10-workbench-preview-1280x800.png)、[源码](screenshots/task-10-workbench-source-1280x800.png)、[1440×900](screenshots/task-10-workbench-1440x900.png) |
| 任务 11：端到端验证与交付文档 | 真实模型端到端、数据库与模型冒烟、完整质量门禁 | 通过 | [端到端最终截图](screenshots/task-11-e2e-final-1280x800.png)；2 个 E2E 测试通过；137 个单元测试通过 |
| 后续增强：模型 token 流式反馈 | DeepSeek SSE、阶段文本提取、NDJSON delta、客户端累积、真实模型和浏览器验证 | 通过 | 392 个 delta；21 个测试文件、159 个测试；[流式截图](screenshots/streaming-delta-1280x800.png) |
| 后续增强：即时反馈与首包提速 | 项目切换 loading、提交即反馈、事件并发持久化、图标放大、模型重试 reset | 通过 | 首个模型增量约 3.0 秒；[切换加载](screenshots/responsive-project-loading-1280x800.png)、[提交即反馈](screenshots/responsive-submit-pending-1280x800.png) |
| 后续修复：EdgeOne 超时与运行状态收敛 | 新部署资源校验、真实模型端到端、并发刷新、数据库状态、预览沙箱和访客隔离 | 通过 | 流约 34 秒完整关闭；版本 1 保存成功；[线上流式截图](screenshots/deployed-streaming-1280x800.png)、[线上完成截图](screenshots/deployed-complete-1280x800.png) |
| 后续体验：移除实时旅行示例 | 组件回归测试、生产构建、真实浏览器截图 | 通过 | 仅保留记账和小游戏两个离线示例；26 个测试文件、175 个测试；[初始状态截图](screenshots/examples-travel-removed-1280x800.png) |
| 工作台偏好 1/4：中英文切换 | 字典/Provider 测试、完整质量门禁、生产构建真实浏览器 | 通过 | 28 个测试文件、179 个测试；刷新保持语言；[英文界面](screenshots/i18n-en-1280x800.png) |
| 工作台偏好 2/4：深浅主题切换 | 主题 CSS/Provider/预览错误测试、完整质量门禁、生产构建真实浏览器 | 通过 | 31 个测试文件、182 个测试；深色/浅色刷新保持；[深色界面](screenshots/theme-dark-1280x800.png)、[浅色界面](screenshots/theme-light-1280x800.png) |
| 工作台偏好 3/4：项目栏收缩与展开 | 侧栏组件测试、完整质量门禁、生产构建真实浏览器 | 通过 | 32 个测试文件、185 个测试；`248px`/`64px` 切换与刷新保持；[收缩态界面](screenshots/sidebar-collapsed-1280x800.png) |
| 工作台偏好 4/4：端到端持久化与完整验收 | 组合偏好 E2E、完整质量门禁、生产构建浏览器巡检、三组视觉截图 | 通过 | 3 个 Playwright 用例通过；32 个测试文件、185 个测试；[中文深色展开](screenshots/preferences-zh-dark-expanded-1280x800.png)、[英文浅色展开](screenshots/preferences-en-light-expanded-1280x800.png)、[英文浅色收缩](screenshots/preferences-en-light-collapsed-1280x800.png) |
| 体验修复：可点击控件手型指针 | 计算样式 E2E、生产构建浏览器巡检、完整质量门禁 | 通过 | 12 个启用控件为 `pointer`；3 个禁用控件为 `not-allowed`；4 个全量 E2E 通过；[界面截图](screenshots/cursor-pointer-1280x800.png) |
| 体验修复：运行完成后的对话去重 | 页面回归测试、真实模型 E2E、生产构建浏览器验证 | 通过 | 首次运行用户消息 1 条、第二次 2 条；“本次运行”残留 0；32 个测试文件、186 个测试；[去重后界面](screenshots/conversation-dedup-1280x800.png) |
| 体验修复：切换修复版本后清除旧预览错误 | PreviewPane 跨版本/刷新回归测试、生产构建真实 iframe 验证、全量门禁 | 通过 | 旧错误在切版本和刷新后清除；32 个测试文件、188 个测试；4 个 E2E 通过；[修复后界面](screenshots/preview-error-cleared-1280x800.png) |

## 任务 1：脚手架与工程基线

- `pnpm lint`：通过
- `pnpm typecheck`：通过
- `pnpm test`：通过
- `pnpm build`：通过
- 界面：`1280x800` 下占位页正常显示，中文标题和 `lang="zh-CN"` 正确

## 任务 2：共享契约与错误模型

- 契约测试：24 个通过
- 完整测试：通过
- `pnpm lint`：通过
- `pnpm typecheck`：通过
- 说明：本任务为纯契约层，没有独立界面

## 任务 3：数据库迁移与 Supabase 客户端

- 迁移结构测试：8 个通过
- 真实数据库冒烟：通过
  - 六张表均可访问
  - `create_project_version` 连续创建版本号 1、2
  - `consume_quota` 额度用尽返回 `-1`
  - 测试数据清理完成
- 残留检查：测试项目 0 个、测试访客 0 个
- `pnpm build`：通过

## 任务 4：访客会话与限流

- 访客会话测试：通过
  - HMAC hash 稳定且不返回原始令牌
  - 新访客签发 `HttpOnly`、`SameSite=Lax` Cookie
  - 缺少 `VISITOR_HASH_SECRET` 时不写 Cookie
- 限流测试：通过
  - 访客额度正常返回剩余次数
  - 超限抛出 `RATE_LIMITED`
  - 全站额度用尽时不调用模型
- 完整测试：5 个测试文件、46 个测试通过
- `pnpm lint`：通过
- `pnpm typecheck`：通过
- `pnpm build`：通过
- 已补充：任务 5 已验证 Cookie 属性和项目接口截图

## 任务 5：项目 API

- 访客隔离测试：通过
  - 访客不能读取其他访客的项目
  - 访客不能读取其他访客的项目详情
  - 访客不能重命名或删除其他访客的项目
- 服务测试：通过
  - 创建项目时从首条需求提取名称
  - 传入名称时优先使用传入名称
  - 重命名时去除首尾空白
- Route Handler 测试：通过
  - `GET /api/projects`
  - `POST /api/projects`
  - `GET /api/projects/:projectId`
  - `PATCH /api/projects/:projectId`
  - `DELETE /api/projects/:projectId`
- 完整测试：6 个测试文件、69 个测试通过
- `pnpm lint`：通过
- `pnpm typecheck`：通过
- `pnpm build`：通过，API 路由为动态路由
- 真实接口验证：
  - `GET /api/health` 返回 `{"ok":true}`
  - `GET /api/projects` 返回 `{"projects":[]}`
  - `POST /api/projects` 返回 `201`，项目名从首条需求提取
  - `GET /api/projects/:projectId` 返回 `{"project":...,"versions":[],"runs":[]}`
  - `DELETE /api/projects/:projectId` 返回 `204`
  - 测试项目和测试访客均已清理
- 真实访客隔离验证：
  - 访客 A 创建项目返回 `201`，列表包含该项目
  - 访客 B 项目列表数量为 `0`
  - 访客 B 读取详情、重命名、删除均返回 `404 NOT_FOUND`
  - 访客 A 删除项目返回 `204`，两个测试访客均已清理
- Cookie 属性：
  - 名称：`mica_visitor`
  - `HttpOnly: true`
  - `Secure: true`（生产服务器）
  - `SameSite: Lax`
  - `Path: /`
  - 有效期：一年
## 任务 6：DeepSeek 客户端与 JSON 解析

- JSON 解析测试：通过
  - 带代码围栏的 JSON
  - 普通 JSON
  - 大写 `JSON` 围栏
  - 非 JSON 文本抛出 `INVALID_MODEL_OUTPUT`
- DeepSeek 客户端测试：通过
  - 合法 JSON 返回并通过 schema 校验
  - 第一次 500、第二次成功时重试一次
  - 两次 500 后抛出 `MODEL_UNAVAILABLE`
  - 非法 JSON 抛出 `INVALID_MODEL_OUTPUT`
  - schema 不匹配抛出 `INVALID_MODEL_OUTPUT`
  - 超时抛出 `MODEL_TIMEOUT`，不重试
  - 网络错误重试一次后成功
  - 不可重试的 400 直接抛出 `MODEL_UNAVAILABLE`
- 完整测试：8 个测试文件、83 个测试通过
- `pnpm lint`：通过
- `pnpm typecheck`：通过
- `pnpm build`：通过
- 说明：本任务使用模拟 `fetch`，不调用真实模型；真实模型冒烟在任务 11 执行
- 后续增强：模型前后附带说明文字时可提取 JSON 对象；非法 JSON 或 schema 不匹配会重试一次
## 任务 7：Agent 阶段与提示词

- Lead 测试：通过
  - 将需求转成任务简报和验收标准
  - 修改任务提示包含当前版本摘要
- Architect 测试：通过
  - 输出三个文件的计划
  - 不接收完整文件内容，只接收文件名
- Engineer 测试：通过
  - 返回完整三文件
  - 修复调用时包含 Reviewer issues
- Reviewer 测试：通过
  - 拒绝时包含 blocker issue
- Schema 测试：通过
  - Lead 至少两条验收标准
  - Architect 和 Engineer 必须覆盖三个不同文件
  - Reviewer 拒绝非法严重级别
- 完整测试：13 个测试文件、94 个测试通过
- `pnpm lint`：通过
- `pnpm typecheck`：通过
- `pnpm build`：通过
- 说明：本任务使用模拟 chat 函数，不调用真实模型；真实模型冒烟在任务 11 执行
- 后续增强：真实模型输出存在偶发字段偏差，Agent schema 丢弃未知字段并为缺失的 versionTitle 提供默认值，提示词补充严格字段示例
## 任务 8：生成物校验与预览组装

- 校验器测试：通过
  - 接受合法文件
  - 拒绝外部脚本、样式和图片
  - 拒绝 JavaScript 语法错误
  - 拒绝 CSS `@import` 和外部 `url(...)`
  - 拒绝 `fetch`、`WebSocket`、动态 `import` 等网络调用
  - 拒绝 `</script>` 和 `</style>` 截断风险
  - 拒绝单文件超过 60KB 和总大小超过 120KB
  - 允许普通文本链接和 data 图片
- 预览组装测试：通过
  - 内联 CSS 和 JS
  - 注入 CSP
  - 移除外部 `<link>` 和 `<script src>`
  - 保留页面文本
  - 不安全关闭标签抛出 `PREVIEW_ASSEMBLY_FAILED`
- 沙箱常量：`allow-scripts allow-forms`，不包含 `allow-same-origin`、`allow-top-navigation`、`allow-popups`
- 完整测试：15 个测试文件、112 个测试通过
- `pnpm lint`：通过
- `pnpm typecheck`：通过
- `pnpm build`：通过
## 任务 9：运行管线与流式 API

- 管线测试：通过
  - 成功时保存版本并完成运行
  - Reviewer 拒绝且修复失败时不保存版本
  - 确定性校验失败时修复一次后通过
  - 确定性校验两次失败时返回 `VALIDATION_FAILED`
  - Lead 失败时不保存版本并标记运行失败
  - Reviewer 仅有 warning 时视为通过
- 运行 Route Handler 测试：通过
  - 成功时返回 `application/x-ndjson` 流
  - 项目无权限返回 `404` 且不扣额度
  - 额度用尽返回 `429` 且不创建运行
  - 失败流包含 `error` 和 `run failed`
  - `ndjsonStream` 按行输出事件
- 版本回退测试：通过
  - 回退创建新版本
  - 版本不存在返回 `404`
- 完整测试：17 个测试文件、125 个测试通过
- `pnpm lint`：通过
- `pnpm typecheck`：通过
- `pnpm build`：通过，新增运行和回退动态路由
- 说明：真实模型流式生成和版本落库将在任务 11 的端到端验证中执行
## 任务 10：桌面工作台 UI

- NDJSON 解析测试：通过
  - 跨 chunk 按行解析
  - 忽略未知事件类型
  - 非法 JSON 抛出错误
- 组件测试：通过
  - 活动卡展开后显示真实事件
  - 没有事件时显示“暂无活动记录”，不显示虚构步骤
  - 失败时显示错误摘要
  - 版本卡预览和继续按钮调用对应回调
  - 运行中禁用提交并显示停止按钮
  - Enter 提交，Shift+Enter 换行
- 完整测试：19 个测试文件、134 个测试通过
- `pnpm lint`：通过
- `pnpm typecheck`：通过
- `pnpm build`：通过
- 真实浏览器验证：
  - 1280×800 无横向溢出，`scrollWidth` 等于 `innerWidth`
  - 1440×900 无横向溢出，`scrollWidth` 等于 `innerWidth`
  - 预览 iframe 正常渲染生成应用，文本可见
  - 源码视图显示文件列表、行号和代码
  - 控制台错误数量为 0
- 截图：
  - [空工作台 1280×800](screenshots/task-10-workbench-empty-1280x800.png)
  - [预览 1280×800](screenshots/task-10-workbench-preview-1280x800.png)
  - [源码 1280×800](screenshots/task-10-workbench-source-1280x800.png)
  - [工作台 1440×900](screenshots/task-10-workbench-1440x900.png)
- 后续修复：
  - 输入区按钮在运行中保持单行，不被压缩；提示文案在空间不足时截断
  - [修复后按钮截图](screenshots/ui-fix-composer-buttons-1280x800.png)
  - 输入区“停止生成”和“提交需求”改为 32×32 图标按钮，通过 `title` 在悬停时显示完整文案
  - 所有可能截断的文本（项目名、版本标题与摘要、活动标题、版本头信息、提示文案等）补充完整 `title`
  - [图标按钮与悬停文案截图](screenshots/icon-buttons-titles-1280x800.png)
  - 源码区只保留一个滚动容器，移除 `pre` 的嵌套滚动；行号列横向滚动时固定在左侧
  - [源码区单滚动容器截图](screenshots/source-single-scrollbar-1280x800.png)

## 任务 11：端到端验证与交付文档

- 端到端测试：通过
  - 创建项目并生成可预览版本；
  - 继续修改生成版本 2；
  - 版本 1 仍可打开；
  - 回退创建版本 3；
  - 刷新后项目、版本和当前版本仍然存在；
  - 访客 B 看不到访客 A 的项目；
  - 生成脚本无法读取宿主 Cookie；
  - 预览 iframe 使用 `allow-scripts allow-forms`，不包含 `allow-same-origin`
- 完整单元测试：19 个测试文件、137 个测试通过
- `pnpm lint`：通过
- `pnpm typecheck`：通过
- `pnpm build`：通过
- `pnpm db:smoke`：通过
  - 六张表均可访问
  - `create_project_version` 连续创建版本号 1、2
  - `consume_quota` 额度用尽返回 -1
  - 测试数据已清理
- `pnpm llm:smoke`：通过
  - `lead_ok=true`
  - 耗时约 2 秒
  - 输出通过 Lead schema 校验
- 最终界面截图：[task-11-e2e-final-1280x800.png](screenshots/task-11-e2e-final-1280x800.png)
- 交付文档：
  - [README.md](../../README.md)
  - [docs/DEPLOYMENT.md](../DEPLOYMENT.md)
- 当时的已知限制：
  - EdgeOne Makers 和 Vercel 部署尚未执行；EdgeOne 已在后续线上验证中完成，Vercel 备用部署仍未执行；
  - DeepSeek `deepseek-flash` 真实输出存在偶发格式偏差，当前对非法 JSON 和 schema 不匹配各重试一次；
  - 生成应用数据保存在浏览器本地，不写入宿主数据库。

## 后续增强：模型 token 流式反馈

- 契约与文档：
  - PRD、ARCHITECTURE 和实施计划已记录 `delta` 协议与阶段级/Token 级流式边界；
  - `RunStreamEventSchema` 增加 `delta` 瞬时事件。
- 服务端：
  - DeepSeek 请求使用 `stream: true`，解析 SSE `data:` 帧、`delta.content` 和 `[DONE]`；
  - 完整拼接 JSON 后执行 `parseJsonText` 和 Zod 校验；
  - 从阶段 JSON 的可见字符串字段提取增量：`brief`、`approach`、`changeSummary`、`summary`；
  - `delta` 不写入 `run_events`，最终 `message` 仍持久化；
  - 请求中止信号传递到上游模型请求，取消后运行标记为 `interrupted`。
- 客户端：
  - `useRunStream` 按 Agent 累积 `delta`；
  - 收到阶段开始、最终 `message`、运行结束或错误时清理临时文本；
  - 阶段流式消息显示“正在输出”标记。
- 自动化验证：
  - 单元测试：21 个测试文件、159 个测试通过；
  - `pnpm lint`：通过；
  - `pnpm typecheck`：通过；
  - `pnpm build`：通过；
  - 端到端测试：2 个通过（约 2.1 分钟），包含“正在输出”可见断言。
- 真实模型验证：
  - NDJSON 响应中收到 392 个 `delta`；
  - Lead 100 个，Architect 151 个，Engineer 89 个，Reviewer 52 个；
  - 各阶段在开始后约 0.3–2.2 秒内出现首批文本增量；
  - 一次完整运行可以边生成边返回，结束后版本保存成功。
- 浏览器验证：
  - 提交需求后界面出现正在输出的部分文本；
  - [流式响应截图](screenshots/streaming-delta-1280x800.png)；
  - 控制台错误为 0。

## 2026-12-22 后续优化：即时反馈与首包提速

- 项目切换：
  - 点击项目后立即更新侧栏选中态和移动端摘要，清空旧项目详情；
  - 对话区与工作区立即显示“正在加载项目内容…”；
  - [项目切换加载态截图](screenshots/responsive-project-loading-1280x800.png)。
- 提交需求：
  - 点击提交后立即显示用户消息、“本次运行”和运行中状态；
  - 新项目不再等待项目列表刷新和项目详情预加载才开始创建运行；
  - 创建项目后通过并发刷新项目列表与详情收敛摘要；
  - [提交即反馈截图](screenshots/responsive-submit-pending-1280x800.png)。
- 服务端首包优化：
  - 移除运行路由中重复的项目归属与基准版本查询，项目归属和版本只加载一次；
  - 基准版本与项目查询并发执行；
  - 持久事件先立即发送，再按预分配序号并发写入 `run_events`；
  - 流关闭前等待持久化完成，避免数据库写入阻塞阶段和文本输出；
  - 实测优化前首个模型增量约 9.4 秒，优化后约 3.0 秒；最后事件后约 0.36 秒关闭流。
- 模型重试：
  - 非法 JSON 或 schema 不匹配最多重试一次；
  - 重试前发送 `delta.reset: true` 清空临时文本，避免重复展示。
- 图标按钮：
  - 停止生成和提交需求按钮为 `36×36`，图标为 `18px`；
  - 保留 `title` 悬停文案与 `aria-label`。
- 质量门禁：
  - `pnpm lint`：通过；
  - `pnpm typecheck`：通过；
  - `pnpm test`：23 个测试文件、165 个测试通过；
  - `pnpm build`：通过；
  - `pnpm test:e2e`：2 个端到端测试通过（约 2 分钟）。

## 2026-12-22 线上部署验证：EdgeOne Makers

- 部署与构建：
  - EdgeOne Makers Free 新部署 ID：`dpfsr6r35pl8`；
  - 资源最后修改时间：`10:36:16 UTC`，晚于修复提交 `3922363`；
  - 线上前端包含“运行流提前结束”校验，确认已切换到新产物；
  - `GET /`、`GET /api/health`、`GET /api/projects` 均返回 `200`。
- 线上真实模型端到端：
  - 运行接口返回 `200 application/x-ndjson`；
  - 提交后约 `4.2` 秒界面出现真实流式文本和“正在输出”；
  - 运行中并发请求项目详情时，运行状态保持 `running`，没有错误信息；
  - 约 `34.0` 秒运行流完整关闭，约 `36.0` 秒界面显示版本 1，超过旧部署的 30 秒平台限制；
  - 数据库只有 1 条运行且状态为 `completed`，`version_id` 非空，`error_code`、`error_message` 均为 `null`；
  - 数据库只有 1 个版本，版本号为 `1`。
- 预览与持久化：
  - 预览 iframe 为 `sandbox="allow-scripts allow-forms"`；
  - 预览脚本读取宿主 Cookie 返回 `blocked`，生成 HTML 不包含外部脚本、样式或图片；
  - 预览正文非空，刷新后当前版本仍为版本 1，版本卡、对话和预览均保留；
  - 浏览器控制台错误 0、页面异常 0、失败请求 0。
- 访客隔离：
  - 独立访客 B 的项目列表不包含访客 A 的项目；
  - 访客 B 读取、修改和删除访客 A 项目的请求均返回 `404`；
  - 访客 A 的读取返回 `200`，删除返回 `204`。
- 数据清理：
  - 测试项目、运行、事件、版本、访客和额度记录均已清理。
- 截图：
  - [线上流式输出 1280×800](screenshots/deployed-streaming-1280x800.png)
  - [线上版本完成 1280×800](screenshots/deployed-complete-1280x800.png)
- 本地质量门禁：
  - `pnpm lint`：通过；
  - `pnpm typecheck`：通过；
  - `pnpm test`：26 个测试文件、174 个测试通过；
  - `pnpm build`：通过；
  - `pnpm test:e2e`：2 个端到端测试通过（约 1.3 分钟）。

## 2026-12-22 后续体验：移除易误解的实时旅行示例

- 需求调整：
  - 移除“搜索目的地、查看天气并规划多日路线”的旅行规划示例；
  - 初始状态只保留记账系统与休闲小游戏两个可离线运行的示例；
  - PRD 明确 MVP 不展示依赖实时天气、地图或路线数据的系统示例，相关能力属于后续受控工具桥接；
  - 架构文档中的通用版本标题示例同步改为“记账系统”。
- 自动化验证：
  - 先新增“不展示旅行规划示例”的失败测试，确认旧界面失败后实现；
  - `pnpm lint`：通过；
  - `pnpm typecheck`：通过；
  - `pnpm test`：26 个测试文件、175 个测试通过；
  - `pnpm build`：通过。
- 浏览器验证：
  - 使用生产构建在 `1280x800` 下打开工作台；
  - 页面只显示记账系统、休闲小游戏两个示例按钮；
  - 页面正文不包含“旅行规划”和“查看天气”；
  - 控制台错误 0，页面异常 0；
  - 验证创建的临时访客已清理；
  - [移除旅行示例后的初始状态](screenshots/examples-travel-removed-1280x800.png)。

## 2026-12-22 工作台偏好设置（1/4）：中英文切换

- 实现：
  - 新增 `zh-CN` 与 `en-US` 类型化字典、`PreferencesProvider` 和工具栏语言按钮；
  - 根布局读取 `mica_locale` Cookie，首屏直接输出正确的 `<html lang>`；
  - 工作台导航、工具栏、对话区、活动卡、版本区、预览/源码空状态、对话框和内置错误文案接入字典；
  - 用户内容、历史记录和生成应用正文不自动翻译；英文界面下示例提示词使用英文。
- 自动化验证：
  - 字典结构与关键文案测试通过；
  - 语言切换测试覆盖界面、`document.documentElement.lang` 与 Cookie；
  - `pnpm lint`：通过；
  - `pnpm typecheck`：通过；
  - `pnpm test`：28 个测试文件、179 个测试通过；
  - `pnpm build`：通过。
- 浏览器验证（生产构建，`1280x800`）：
  - 默认语言 `zh-CN`，点击语言按钮后切换为 `en-US`；
  - 侧栏、对话区、工具栏、示例和空状态均显示英文；
  - 刷新后语言保持为英文，无横向溢出；
  - 控制台错误 0、页面异常 0；验证访客已清理；
  - [英文界面 1280×800](screenshots/i18n-en-1280x800.png)。

## 2026-12-22 工作台偏好设置（2/4）：深浅主题切换

- 实现：
  - `globals.css` 使用 `@theme inline`，将颜色 token 映射到 `--mica-*` 运行时变量；
  - 新增 `:root[data-theme="dark"]` 与 `:root[data-theme="light"]` 两套主题；
  - 新增 `ThemeToggle` 并接入工作台工具栏，通过 `mica_theme` Cookie 持久化；
  - 危险按钮、对话错误和预览运行时错误统一改用主题化或固定深色错误前景；
  - 预览空状态和运行时错误条使用主题无关的深色文字，保证浅色画布上可读。
- 自动化验证：
  - `pnpm test -- tests/client/theme-switch.test.tsx tests/theme/css-tokens.test.ts`：2 个测试通过；
  - `pnpm test -- tests/client/preview-pane-error.test.tsx`：1 个测试通过；
  - `pnpm test`：31 个测试文件、182 个测试通过；
  - `pnpm lint`：通过；
  - `pnpm typecheck`：通过；
  - `pnpm build`：通过。
- 浏览器验证（本地开发服务器，`1280x800`）：
  - 默认深色主题 `data-theme="dark"`，点击“切换为浅色主题”后变为 `light`；
  - 刷新后主题保持，`mica_theme=light` Cookie 存在；
  - 侧栏、对话区、工具栏、预览空状态和源码空状态文字可读；
  - `htmlScrollWidth`、`htmlClientWidth`、`bodyScrollWidth` 均为 `1280`，无横向溢出；
  - 控制台错误 0、页面异常 0；
  - [深色界面 1280×800](screenshots/theme-dark-1280x800.png)、[浅色界面 1280×800](screenshots/theme-light-1280x800.png)。

## 2026-12-22 工作台偏好设置（3/4）：项目栏收缩与展开

- 实现：
  - `AppShell` 根据 `sidebarCollapsed` 应用 `workbench-sidebar-collapsed` 类并输出 `data-sidebar-collapsed`；
  - `globals.css` 增加收缩态网格 `64px 400px minmax(0, 1fr)`；
  - `ProjectSidebar` 增加 `collapsed` 与 `onToggleCollapsed`，展开态头部提供收起按钮，收缩态保留品牌、展开、新建项目和项目首字符按钮；
  - `page.tsx` 复用 `PreferencesProvider` 的 `sidebarCollapsed` 与 `toggleSidebar`，通过 `mica_sidebar_collapsed` Cookie 持久化。
- 自动化验证：
  - `pnpm test -- tests/client/sidebar-collapse.test.tsx`：1 个测试文件、3 个测试通过；
  - `pnpm test`：32 个测试文件、185 个测试通过；
  - `pnpm lint`：通过；
  - `pnpm typecheck`：通过；
  - `pnpm build`：通过。
- 浏览器验证（生产构建，`1280x800`）：
  - 展开态侧栏宽度 `248px`，收缩态宽度 `64px`，对话区保持 `400px`，工作区为 `816px`；
  - 收缩态可点击项目徽标选中项目，展开按钮与新建项目按钮均可见；
  - 刷新后收缩状态保持；重新展开后项目名称、状态及重命名/删除入口恢复；
  - `htmlScrollWidth`、`htmlClientWidth`、`bodyScrollWidth` 均为 `1280`，无横向溢出；
  - 控制台错误 0、页面异常 0、失败请求 0；
  - [收缩态界面 1280×800](screenshots/sidebar-collapsed-1280x800.png)。

## 2026-12-22 工作台偏好设置（4/4）：端到端持久化与完整验收

- 实现：
  - 新增 `tests/e2e/preferences.spec.ts`，在同一浏览器上下文中依次切换语言、主题和侧栏状态，并验证刷新后全部保持；
  - README、PRD 和 ARCHITECTURE 同步记录三项界面偏好、Cookie 属性与不自动翻译范围。
- 自动化验证：
  - `pnpm test:e2e -- tests/e2e/preferences.spec.ts`：1 个测试通过；
  - `pnpm lint`：通过；
  - `pnpm typecheck`：通过；
  - `pnpm test`：32 个测试文件、185 个测试通过；
  - `pnpm build`：通过，Next.js 16.5.3 生产构建成功；
  - `pnpm test:e2e`：3 个端到端测试通过（约 2.5 分钟），覆盖偏好持久化、主流程和访客隔离。
- 生产构建浏览器巡检（`1280x800`）：
  - 默认首屏为 `lang="zh-CN"`、`data-theme="dark"`、`data-sidebar-collapsed="false"`；
  - 切换英文、浅色与收缩后，服务端首屏输出 `<html lang="en-US" data-theme="light" data-sidebar-collapsed="true">`，刷新后保持一致；
  - `mica_locale=en-US`、`mica_theme=light`、`mica_sidebar_collapsed=1` 三个偏好 Cookie 的 `Path=/`、`SameSite=Lax`、有效期约一年，不使用 `HttpOnly`；HTTPS 下的 `Secure` 分支由 Provider 实现并已审查；
  - 所有图标按钮的 `title` 与当前语言的 `aria-label` 一致，悬停文案正确；
  - `htmlScrollWidth`、`bodyScrollWidth` 与视口宽度均为 `1280`，无横向溢出；
  - 控制台错误 0、页面异常 0、失败请求 0；
  - 主流程 E2E 再次验证生成应用 iframe 为 `sandbox="allow-scripts allow-forms"`、不能读取宿主 Cookie、外部资源拦截未受影响。
- 视觉验收：
  - 三张组合截图均为 `1280x800`，中英文界面无重叠或控件截断，英文侧栏副标题保留省略号与完整 `title`；
  - 深色与浅色主题的正文、次要文本、主操作按钮和禁用态对比清晰。
- 数据清理：
  - 已删除本次验证创建的 6 个临时访客及其级联项目、版本、运行、事件和额度记录；未修改此前已有数据。
- 截图：
  - [中文 + 深色 + 展开](screenshots/preferences-zh-dark-expanded-1280x800.png)
  - [英文 + 浅色 + 展开](screenshots/preferences-en-light-expanded-1280x800.png)
  - [英文 + 浅色 + 收缩](screenshots/preferences-en-light-collapsed-1280x800.png)

## 2026-12-23 体验修复：可点击控件使用手型指针

- 需求：
  - 工作台所有可点击按钮、标签页、示例、项目条目、下拉框及其关联标签使用手型指针；
  - `docs/PRD.md` 的“10.2 可访问性”已补充对应约束。
- 实现：
  - `src/app/globals.css` 在 base layer 为启用的按钮、下拉框、链接、标签页、复选框/单选框、`summary` 与关联 `label` 设置 `cursor: pointer`；
  - 为禁用按钮、输入、下拉框和带 `aria-disabled="true"` 的控件设置 `cursor: not-allowed`。
- 自动化验证：
  - `PLAYWRIGHT_PORT=3103 pnpm test:e2e -- tests/e2e/cursor.spec.ts`：1 个测试通过（7.1 秒）；
  - 生产构建独立端口运行同一用例：1 个测试通过（4.8 秒）；
  - `pnpm lint`：通过；
  - `pnpm typecheck`：通过；
  - `pnpm test`：32 个测试文件、185 个测试通过；
  - `pnpm build`：通过；
  - 生产构建全量 E2E：4 个测试通过（约 1.3 分钟），覆盖鼠标指针、工作台偏好、真实模型主流程和访客隔离。
- 生产构建浏览器巡检（`1280x800`）：
  - 当前首屏 12 个启用控件计算样式均为 `cursor: pointer`，包括侧栏操作、示例、标签页、设备宽度、刷新、语言和主题按钮；
  - 3 个禁用控件（提交需求、复制错误、版本选择）均为 `cursor: not-allowed`；
  - 版本下拉框启用时，下拉框与其关联标签均为 `cursor: pointer`；禁用时下拉框为 `not-allowed`；
  - `htmlScrollWidth`、`bodyScrollWidth` 与视口宽度均为 `1280`，无横向溢出；
  - 控制台错误 0、页面异常 0、失败请求 0；
  - [界面截图 1280×800](screenshots/cursor-pointer-1280x800.png)。
- 数据清理：
  - 已删除本次验证创建的 11 个临时访客，级联清理 1 个项目、3 个版本、2 次运行、40 条运行事件和 1 条额度记录；未修改此前已有数据。

## 2026-12-23 体验修复：运行完成后的对话去重

- 问题原因：
  - 运行流结束后，`onSettled` 已将同一次运行刷新进 `project.detail.runs`；
  - `useRunStream` 中上一次实时流的 `currentPrompt`、`events` 和 `streaming` 仍被 `ChatPanel` 渲染，导致同一用户消息、Agent 消息、活动卡和版本卡与持久化记录重复展示。
- 实现：
  - `src/app/page.tsx` 从实时事件中提取当前 `runId`；当项目详情的 `runs` 已包含同一 `runId` 时，只展示持久化记录并隐藏实时覆盖层；
  - 在持久化详情返回前继续显示实时状态，避免切换闪烁；按 `runId` 而不是提示词文本判断，重复提交相同提示词时仍能正常显示新的运行。
- 自动化验证：
  - 先新增失败回归测试，修复前用户消息、Agent 消息数量均为 2，修复后 `tests/client/home-responsive.test.tsx` 4 个测试通过；
  - `tests/e2e/mica.spec.ts` 增加断言：第一次运行后“你”为 1 条，第二次后为 2 条，运行完成后“本次运行”为 0 条；
  - `pnpm lint`：通过；
  - `pnpm typecheck`：通过；
  - `pnpm test`：32 个测试文件、186 个测试通过；
  - `pnpm build`：通过；
  - 生产构建全量 E2E：4 个测试通过（约 4.4 分钟），包含真实模型两次生成、继续修改、回退和刷新恢复。
- 生产构建浏览器验证（`1280x800`）：
  - 使用固定测试接口数据模拟实时流结束并刷新持久化记录；
  - 页面用户消息 `1` 条、Agent 消息 `1` 条、“本次运行”临时卡 `0` 条；
  - [去重后界面 1280×800](screenshots/conversation-dedup-1280x800.png)。
- 数据清理：
  - 已删除本次 E2E 创建的 5 个临时访客，级联清理 1 个项目、3 个版本、2 次运行、40 条运行事件和 1 条额度记录；未修改此前已有数据。

## 2026-12-23 体验修复：切换修复版本后清除旧预览错误

- 问题原因：
  - `PreviewPane` 的 `runtimeError` 只在收到运行时错误时写入，没有在 `files` 或 `refreshKey` 变化时清空；
  - 生成修复版本后，旧错误仍由组件本地状态渲染；如果之后切回此前出错的同一版本，旧错误还可能重新出现；
  - 检查数据库中现有版本 3 的生成文件，已加入空节点保护，原错误条属于切换版本后的旧界面状态。
- 实现：
  - `src/components/preview/PreviewPane.tsx` 使用由 `files` 与 `refreshKey` 派生的 `previewIdentity` 标识当前预览；
  - 只有属于当前预览标识的错误才展示，切换版本、生成新版本或手动刷新后旧错误立即失效；同时调用 `onErrorChange(null)` 清除父级“复制错误”状态；
  - 新版本若再次产生运行时错误，仍会通过相同的 iframe `postMessage` 链路重新显示新错误。
- 自动化验证：
  - 先新增两个失败测试：切换到新文件、手动刷新后旧的类名错误仍显示；修复后 `tests/client/preview-pane-error.test.tsx` 3 个测试通过；
  - `pnpm lint`：通过；
  - `pnpm typecheck`：通过；
  - `pnpm test`：32 个测试文件、188 个测试通过；
  - `pnpm build`：通过；
  - 生产构建全量 E2E：4 个测试通过（约 3.6 分钟），真实模型生成、继续修改、回退和刷新恢复保持通过。
- 生产构建浏览器验证（`1280x800`）：
  - 使用两个固定测试版本：旧版本真实触发 `Cannot read properties of null (reading 'classList')`，错误条数量为 1；
  - 切换到修复版本后错误条数量为 0，iframe 正文显示“已修复”，且“复制错误”按钮恢复禁用；
  - [修复后界面 1280×800](screenshots/preview-error-cleared-1280x800.png)。
- 数据清理：
  - 已删除本次 E2E 创建的 5 个临时访客，级联清理 1 个项目、3 个版本、2 次运行、40 条运行事件和 1 条额度记录；未修改此前已有数据。

## 后续约定

从任务 5 开始，每个任务结束后补充：

- 对应测试命令和结果
- 数据库或接口验证结果
- 有界面时提供 `1280x800` 截图；布局任务额外提供 `1440x900` 截图
- 截图路径和文件名写入本文件











