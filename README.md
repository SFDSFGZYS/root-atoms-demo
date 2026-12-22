# Mica

Mica 是一个通用 AI 应用构建 Agent 工作台。用户在项目对话中描述想构建的系统，Agent 团队完成任务简报、架构规划、代码生成、校验修复，并交付一个带实时预览的命名版本。后续对话基于用户选定的版本继续修改，而不是从头重写。

当前仓库处于 MVP 实施阶段，本 README 会随任务推进持续更新。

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

## 常用脚本

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动本地开发服务器 |
| `pnpm build` | 生产构建 |
| `pnpm start` | 启动生产服务器 |
| `pnpm lint` | 运行 ESLint |
| `pnpm typecheck` | 运行 TypeScript 类型检查 |
| `pnpm test` | 运行 Vitest 单元测试 |
| `pnpm test:e2e` | 运行 Playwright 端到端测试 |

## 目录结构

```text
src/
  app/                 页面、布局和薄 Route Handler
  components/          仅客户端 UI
  lib/contracts/       前后端共享的 Zod 契约和 DTO
  server/              仅服务端模块
docs/                  产品、架构和实施计划
tests/                 单元测试和端到端测试
supabase/              数据库迁移
```

详细的产品范围见 `docs/PRD.md`，技术边界见 `docs/ARCHITECTURE.md`，任务拆解见 `docs/superpowers/plans/2026-12-21-mica-mvp.md`。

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
- [ ] 任务 11：端到端验证与交付文档






