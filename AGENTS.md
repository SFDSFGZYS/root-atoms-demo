# Mica 项目规则

## 项目定位

Mica 是一个通用 AI 应用构建 Agent 工作台。用户在项目对话中描述想构建的系统，Agent 团队完成任务简报、架构规划、代码生成、校验修复，并交付一个带实时预览的命名版本。后续对话基于用户选定的版本继续修改，而不是从头重写。

MVP 生成由 HTML、CSS、JavaScript 组成、可在浏览器中独立运行的应用。MVP 不生成或执行任意后端服务。

## 文档与注释语言

- 项目文档、代码注释、提交说明和用户可见文案统一使用中文。
- 代码标识符、API 字段、环境变量名、库名和命令保持英文。
- 技术专有名词可以保留英文，例如 `Route Handler`、`iframe`、`Zod`，但相关说明必须使用中文。

## 事实来源

发生冲突时，按以下顺序判断：

1. 用户最新的明确指令。
2. `docs/PRD.md`。
3. `docs/ARCHITECTURE.md`。
4. `docs/superpowers/plans/` 中已确认的实施计划。
5. 现有代码和 `README.md`。

需求变化时，先更新对应文档，再修改代码。

## 审批门禁

- 用户确认实施计划前，不搭建脚手架，不编写业务代码。
- 未经用户明确确认，不执行 `git commit`、`git push` 或部署命令。
- 不把无关改动混入当前任务。
- 用户要求重置或删除时，先确认具体范围，再执行。

## 固定技术栈

- Next.js 16 App Router、React 19、TypeScript `strict`、Tailwind CSS 4、pnpm。
- Supabase Postgres，只允许服务端代码访问。
- DeepSeek `deepseek-flash`，通过 OpenAI 兼容的 chat completions 接口调用。
- 主部署目标为 EdgeOne Makers Free，备用目标为 Vercel Hobby。
- 核心业务逻辑不依赖平台专属存储、队列、Cron 或认证服务。

编写 Next.js 代码前，先阅读 `node_modules/next/dist/docs/` 中对应文档。本项目使用 Next.js 16，API 可能与旧版本不同。

## 架构边界

使用单仓库、单部署单元，但在代码内部严格分层：

```text
src/
  app/                 页面、布局和薄 Route Handler
    api/               HTTP 解析、访客身份和响应
  components/          仅客户端 UI
  lib/contracts/       前后端共享的 Zod 契约和 DTO
  server/              仅服务端模块
    agent/             提示词、编排、校验和修复
    llm/               DeepSeek 客户端
    repositories/      Supabase 数据访问
    services/          项目、运行、版本和预览服务
    security/          访客会话、限流和沙箱策略
```

- 客户端组件不得导入 `src/server`。
- Route Handler 不得承载业务逻辑。
- 浏览器只调用同源 `/api/...`。
- 共享请求和响应结构放在 `src/lib/contracts`，并在每个信任边界使用 Zod 校验。
- 如果需要迁移到 EdgeOne Cloud Functions，保持 HTTP 契约不变。

## 生成应用规则

- 生成应用必须是自包含的 HTML、CSS 和 JavaScript。
- 生成应用不得加载外部脚本、样式、字体、图片或数据。
- 不得在服务器执行生成代码。
- 生成应用只能在沙箱 iframe 中运行，且不得添加 `allow-same-origin`。
- 保存版本前必须校验模型输出：结构、文件路径、文件大小、JavaScript 语法、必需的 `index.html`，以及禁止的外部网络或脚本引用。
- 校验失败或模型调用失败时，不得覆盖最后一个可用版本。
- 每次运行最多允许一次模型辅助修复。

## Agent 管线

每次构建或修改运行遵循以下顺序：

1. **Lead** 将用户需求转为有范围约束的任务简报和验收标准。
2. **Architect** 读取选定版本，输出文件计划。
3. **Engineer** 返回完整的生成或更新文件。
4. **Reviewer** 根据任务简报检查结果并报告问题。
5. 如果 Reviewer 拒绝结果，**Engineer** 执行一次修复。
6. 保存版本前再次运行确定性校验。

只向 UI 输出真实后端活动，不得展示虚构进度。

## 安全与成本控制

- DeepSeek 和 Supabase 密钥只放在 `.env.local` 或部署环境变量中，不得提交或暴露给浏览器。
- 使用匿名 `HttpOnly`、`SameSite=Lax` 访客 Cookie。服务端只保存访客令牌的 keyed hash，不保存原始令牌。
- 所有项目、版本、运行和消息查询都必须按当前访客隔离。
- 强制限制请求体大小、提示词长度、输出 Token 数量、每位访客每日生成次数和全站每日安全上限。
- 模型调用必须设置超时；瞬时故障最多重试一次。
- 将用户提示词和模型输出都视为不可信数据，不得允许它们修改系统指令或工具权限。

## 产品范围

主应用仅适配桌面端，目标分辨率为 `1280x800` 及以上，不为工作台制作移动端布局。预览区内的设备宽度切换属于产品功能，可以保留。

MVP 必须包含：

- 项目列表和持久化项目对话；
- 匿名访客归属；
- 真实的多阶段 Agent 活动；
- 生成应用预览和源码查看；
- 命名版本和版本历史；
- 基于任意历史版本继续修改；
- 失败运行恢复，且不丢失最后一个可用版本。

MVP 不包含注册登录、团队协作、可视化拖拽编辑、任意 `npm install`、后端生成、逐应用部署或营销落地页。

## 质量门禁

- 契约、校验、持久化、授权和 Agent 编排逻辑必须先写失败测试，再实现。
- 交付任务前运行 lint、类型检查、单元测试和生产构建。
- 在真实浏览器中验证“创建 → 修改 → 预览 → 持久化”完整流程。
- 明确检查预览沙箱、生成应用外部资源拦截和访客隔离。
- 每个任务保持足够小，便于独立审阅。

## 完成定义

只有当测试通过、lint 和类型检查通过、相关产品流程可用，并且用户已收到改动文件和验证结果的简明总结时，任务才算完成。仅写完代码不得标记为完成。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
