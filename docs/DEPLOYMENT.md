# Mica 部署说明

Mica 是单仓库、单部署单元的 Next.js 应用。主部署目标为 EdgeOne Makers Free，备用目标为 Vercel Hobby。核心业务逻辑不依赖平台专属存储、队列、Cron 或认证服务。

## 环境变量

在部署平台配置以下环境变量，不要提交到 Git：

```env
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
DEEPSEEK_API_KEY=
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-flash
VISITOR_HASH_SECRET=
VISITOR_DAILY_LIMIT=20
GLOBAL_DAILY_LIMIT=200
```

注意：

- `SUPABASE_SERVICE_ROLE_KEY` 使用 Supabase 新版 `sb_secret_...` 密钥，不要使用 `sb_publishable_...`。
- `VISITOR_HASH_SECRET` 一旦投入使用不要随意更换，否则已有访客会被视为新访客。
- 不使用任何 `NEXT_PUBLIC_` 密钥变量。

## EdgeOne Makers

1. 在 EdgeOne Makers 中导入 GitHub 仓库。
2. 构建命令设置为：

```bash
pnpm build
```

3. 输出目录设置为：

```text
.next
```

4. 确认项目根目录存在 `edgeone.json`，其中 Node.js Cloud Functions 最大执行时长设置为平台上限 `120` 秒：

```json
{
  "cloudFunctions": {
    "nodejs": {
      "maxDuration": 120
    }
  }
}
```

   该配置省略时平台默认仅允许 30 秒，可能在模型生成约 30–40 秒时提前断开 NDJSON 流。

5. 配置上述环境变量。
6. 部署后检查：

```text
GET /api/health -> {"ok":true}
GET /api/projects -> {"projects":[]}
POST /api/projects -> 201
POST /api/projects/:id/runs -> application/x-ndjson
```

7. 实测 NDJSON 流能否持续输出到终止 `run` 事件，以及完整生成是否能在 120 秒内保存版本。
8. 在中国大陆网络环境下访问，记录首屏时间和流式响应表现。

如果流式响应或超时限制不满足要求，临时将 Vercel 作为主链接，并记录原因。

## Vercel 备用

1. 导入同一 GitHub 仓库。
2. 函数区域设置为 `hkg1`。
3. 配置相同环境变量。
4. 不使用 Vercel 专属存储、Cron 或队列。
5. 部署后重复上述健康检查和流式验证。

## 构建与运行

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

本地生产验证：

```bash
pnpm build
pnpm start
```

## 界面偏好 Cookie

- `mica_locale`：当前界面语言，值为 `zh-CN` 或 `en-US`，默认 `zh-CN`。
- `mica_theme`：当前主题，值为 `dark` 或 `light`，默认 `dark`。
- `mica_sidebar_collapsed`：项目栏是否收缩，值为 `0` 或 `1`，默认 `0`。
- 属性：`Path=/; Max-Age=31536000; SameSite=Lax`，HTTPS 下增加 `Secure`。
- 这三项只保存界面偏好，不包含密钥、提示词或用户内容，因此允许客户端写入且不使用 `HttpOnly`；访客身份 Cookie `mica_visitor` 仍使用 `HttpOnly`。

## 流式响应注意事项

- 运行接口返回 `application/x-ndjson`。
- 响应头包含 `Cache-Control: no-store` 和 `X-Accel-Buffering: no`。
- 每个事件先写入 `run_events`，再发送到客户端。
- 每条运行流必须以 `completed`、`failed` 或 `interrupted` 的终止 `run` 事件结束；客户端遇到提前 EOF 会显示错误并刷新项目状态。
- 客户端断开后，服务端通过 `AbortSignal` 中止上游模型调用并标记运行中断。
- 刷新项目详情时，只把超过 5 分钟未更新的残留 `running` 运行标记为 `interrupted`，避免并发刷新误伤正在执行的运行。
- 运行完成时会显式清除残留的 `error_code` 和 `error_message`。
- 代理或平台如果缓冲响应，会导致客户端长时间看不到阶段事件，需要在平台侧关闭缓冲。

## 模型调用

- Base URL：`https://api.deepseek.com`。
- Model：`deepseek-flash`。
- 单次调用超时 90 秒。
- 408、409、429、5xx 和网络错误最多重试一次。
- 非法 JSON 和 schema 不匹配最多重试一次。
- 不在日志中记录 API Key、Cookie 或完整模型输出。

## 数据库

- 在 Supabase SQL Editor 执行 `supabase/migrations/0001_init.sql`。
- 所有表启用 RLS，浏览器不直接访问 Supabase。
- 服务端使用 service role 访问数据。
- 部署前运行：

```bash
pnpm db:smoke
```

## 平台能力边界

MVP 不使用：

- 平台专属对象存储；
- 平台专属队列；
- 平台专属 Cron；
- 平台专属认证服务；
- 边缘专属数据库。

如果需要迁移到 EdgeOne Cloud Functions 或其他平台，保持同源 `/api/...` HTTP 契约不变。

## EdgeOne Makers 实测记录（2026-12-22）

- 部署：EdgeOne Makers Free，预览部署 ID `dpfsr6r35pl8`，构建时间约 `10:36 UTC`。
- 前端产物包含新增的终止事件校验，确认不是旧部署缓存。
- 入口页、`GET /api/health`、`GET /api/projects` 均返回 `200`。
- 匿名访客 Cookie `mica_visitor` 为 `HttpOnly`、`Secure`、`SameSite=Lax`。
- 真实 DeepSeek 生成：
  - 约 `4.2` 秒出现首段可见流式文本；
  - 约 `34.0` 秒运行流完整关闭并收到终止 `run` 事件，超过平台原 30 秒默认上限；
  - 约 `36.0` 秒界面显示版本 1。
- 运行中并发读取项目详情保持 `running`，未误标为 `interrupted`。
- 数据库最终状态为 `completed`，`version_id` 非空，`error_code` 和 `error_message` 均为 `null`。
- 预览 iframe 为 `sandbox="allow-scripts allow-forms"`，脚本无法读取宿主 Cookie，HTML 无外部资源引用。
- 刷新后版本 1、对话和预览仍可用，控制台错误和失败请求均为 0。
- 独立访客 B 无法在列表看到访客 A 的项目，读取、修改和删除均返回 `404`。
- 测试项目、运行、版本、访客和额度记录均已清理。

## 上线检查清单

- [x] `/api/health` 返回 `{"ok":true}`。
- [x] 首次访问会设置 `mica_visitor` HttpOnly Cookie。
- [x] 创建项目、生成版本和刷新恢复已在 EdgeOne 线上验证。
- [x] 继续修改、版本保留和回退已由本地 Playwright 验证。
- [x] NDJSON 流持续输出，没有长时间空白。
- [x] 流正常收到终止 `run` 事件，120 秒内完成生成并保存版本。
- [x] 生成应用无法读取宿主 Cookie 或加载外部资源。
- [x] 访客 B 无法读取、修改或删除访客 A 的项目。
- [x] 每日额度上限已由自动化测试验证。
- [ ] 日志中没有 API Key、Cookie 或完整提示词。
