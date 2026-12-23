# Mica

Mica 是一个通用 AI 应用构建 Agent 工作台。用户在项目对话中描述想构建的系统，Agent 团队完成任务简报、架构规划、代码生成、校验修复，并交付一个带实时预览的命名版本。后续对话基于用户选定的版本继续修改，而不是从头重写。

![Mica 工作台](docs/verification/screenshots/task-11-e2e-final-1280x800.png)

## 功能

- 项目列表、创建、重命名和删除。
- 持久化项目对话和真实 Agent 活动时间线。
- 匿名访客归属，无需注册登录。
- Lead、Architect、Engineer、Reviewer 四个真实模型阶段。
- 模型调用采用流式接收，阶段内实时展示模型文本增量，最终消息和版本仍以校验结果为准。
- 生成应用的安全沙箱预览和源码查看。
- 命名版本、版本历史、任意版本继续修改和回退。
- 失败运行保留错误信息，不覆盖最后一个可用版本。
- 初始示例只保留可离线运行的记账系统和小游戏，避免暗示支持实时天气或路线数据。
- 工作台支持中英文界面切换并持久化语言偏好；历史内容和生成应用正文不自动翻译。
- 工作台支持深色与浅色主题切换并持久化主题偏好，刷新后无明暗闪烁。
- 左侧项目栏可在 `248px` 展开态和 `64px` 图标轨道之间收缩/展开并持久化。
- 桌面端三栏工作台，目标分辨率 `1280x800` 及以上。

## 技术栈

- Next.js 16 App Router、React 19、TypeScript strict
- Tailwind CSS 4、lucide-react
- Zod、Supabase Postgres、DeepSeek `deepseek-flash`
- Vitest、React Testing Library、Playwright
- pnpm

## 本地启动

前置要求：Node.js 20 及以上、pnpm 10 及以上。

```powershell
pnpm install
Copy-Item .env.example .env.local
pnpm dev
```

打开 `http://localhost:3000`。`.env.local` 中的密钥只允许放在本地或部署环境变量中，不得提交。

## 环境变量

| 变量 | 说明 |
| --- | --- |
| `SUPABASE_URL` | Supabase Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase `sb_secret_...` 服务端密钥 |
| `DEEPSEEK_API_KEY` | DeepSeek API Key |
| `DEEPSEEK_BASE_URL` | 默认 `https://api.deepseek.com` |
| `DEEPSEEK_MODEL` | 默认 `deepseek-flash` |
| `VISITOR_HASH_SECRET` | 访客令牌 HMAC 密钥，生成后不要随意更换 |
| `VISITOR_DAILY_LIMIT` | 每位访客每日生成次数，默认 20 |
| `GLOBAL_DAILY_LIMIT` | 全站每日生成次数，默认 200 |

生成 `VISITOR_HASH_SECRET`：

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

## Supabase 配置

1. 在 <https://supabase.com/dashboard> 创建 Free 项目，Region 建议选择 Singapore。
2. 在 **Project Settings → API** 复制 Project URL 和 `sb_secret_...` 密钥。
3. 打开 **SQL Editor**，执行 `supabase/migrations/0001_init.sql`。
4. 运行数据库冒烟测试：

```powershell
pnpm db:smoke
```

预期输出：

```text
✓ 六张表均可访问
✓ create_project_version 连续创建版本号为 1、2
✓ consume_quota 在额度用尽时返回 -1
✓ 测试数据已清理
数据库冒烟测试通过
```

## DeepSeek 配置

在 `.env.local` 中填写 `DEEPSEEK_API_KEY`。运行一次真实 Lead 调用：

```powershell
pnpm llm:smoke
```

脚本只输出是否通过 schema 校验、耗时和错误码，不打印完整提示词或密钥。

## 常用脚本

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动本地开发服务器 |
| `pnpm build` | 生产构建 |
| `pnpm start` | 启动生产服务器 |
| `pnpm lint` | 运行 ESLint |
| `pnpm typecheck` | 生成 Next.js 类型并运行 TypeScript 检查 |
| `pnpm test` | 运行 Vitest 单元测试 |
| `pnpm test:e2e` | 运行 Playwright 端到端测试 |
| `pnpm db:smoke` | 真实数据库冒烟测试 |
| `pnpm llm:smoke` | 真实 DeepSeek Lead 冒烟测试 |

## 架构摘要

```text
Browser (desktop)
  |
  | same-origin HTTPS
  v
Next.js App Router
  |- React UI
  |- Route Handlers /api/...
  |- Server-only services
       |- DeepSeek API (server to server)
       |- Supabase Postgres (server to server)
       |- Generated preview sandbox (browser iframe)
```

- `src/app/api` 只负责 HTTP 解析、访客身份和响应。
- `src/server/services` 承载项目、运行、版本和预览业务逻辑。
- `src/server/repositories` 只做 Supabase 数据访问，并按访客隔离。
- `src/lib/contracts` 放前后端共享的 Zod 契约和 DTO。
- 客户端组件不导入 `src/server`。

## 安全边界

- DeepSeek 和 Supabase 密钥只存在于服务端环境变量。
- 访客 Cookie 使用 `HttpOnly`、`SameSite=Lax`，生产环境加 `Secure`；服务端只保存 HMAC hash。
- 界面偏好 Cookie `mica_locale`、`mica_theme`、`mica_sidebar_collapsed` 只保存语言、主题和侧栏状态，不使用 `HttpOnly`，不包含密钥。
- 所有项目、版本、运行和事件查询按当前访客隔离。
- 生成应用只能使用自包含的 HTML、CSS 和 JavaScript。
- 生成应用在无 `allow-same-origin` 的沙箱 iframe 中运行，并注入 CSP。
- 保存版本前执行结构、大小、JavaScript 语法和外部资源校验。
- 失败运行不保存半成品版本，不覆盖最后一个可用版本。
- 每位访客和全站都有每日生成上限。

## 验证

```powershell
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
pnpm db:smoke
pnpm llm:smoke
```

端到端测试覆盖：

- 创建项目并生成可预览版本；
- 继续修改生成版本 2；
- 版本 1 仍可打开；
- 回退创建版本 3；
- 刷新后项目、版本和当前版本仍然存在；
- 访客 B 看不到访客 A 的项目；
- 生成脚本无法读取宿主 Cookie；
- 预览 iframe 使用 `allow-scripts allow-forms`，不包含 `allow-same-origin`；
- 语言、主题和侧栏状态刷新后保持。

### EdgeOne Makers 线上验证

EdgeOne Makers Free 已部署并通过真实模型验证：

- `edgeone.json` 将函数最大执行时长提升至平台上限 120 秒；
- 首段流式文本约 4.2 秒可见，运行流约 34 秒完整关闭并收到终止事件；
- 版本 1 保存成功，运行中并发刷新不会误标中断；
- 数据库运行状态为 `completed`，`error_code` 和 `error_message` 均为 `null`；
- 刷新后版本、对话和预览仍存在，访客 B 无法读取或修改访客 A 的项目；
- 预览沙箱无法读取宿主 Cookie，也未引用外部资源。

线上截图：[流式输出](docs/verification/screenshots/deployed-streaming-1280x800.png)、[版本完成](docs/verification/screenshots/deployed-complete-1280x800.png)。

详细验证记录和截图见 [docs/verification/README.md](docs/verification/README.md)。

## 当前进度

- [x] 任务 1：脚手架与工程基线
- [x] 任务 2：共享契约与错误模型
- [x] 任务 3：数据库迁移与 Supabase 客户端
- [x] 任务 4：访客会话与限流
- [x] 任务 5：项目 API
- [x] 任务 6：DeepSeek 客户端与 JSON 解析
- [x] 任务 7：Agent 阶段与提示词
- [x] 任务 8：生成物校验与预览组装
- [x] 任务 9：运行管线与流式 API
- [x] 任务 10：桌面工作台 UI
- [x] 任务 11：端到端验证与交付文档
- [x] 工作台偏好 1/4：中英文切换
- [x] 工作台偏好 2/4：深浅主题切换
- [x] 工作台偏好 3/4：项目栏收缩与展开
- [x] 工作台偏好 4/4：端到端持久化与完整验收

## 已知限制与下一步

- EdgeOne Makers Free 已部署并通过真实生成、流式响应、持久化和访客隔离验证；Vercel Hobby 备用部署尚未执行。
- 真实模型输出存在偶发性，对非法 JSON 或 schema 不匹配最多重试一次；重试前会清空已展示的临时文本并重新输出；持续失败会返回 `INVALID_MODEL_OUTPUT`，不会保存半成品版本。
- 运行队列、停止后继续、预览错误 Resolve、版本差异视图和受控工具桥接属于后续优先级。
- 生成应用数据目前保存在浏览器本地，不写入宿主数据库。
