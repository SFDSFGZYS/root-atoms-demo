# Mica 技术架构

状态：草案，等待用户确认  
日期：2026-12-21

## 1. 架构目标

1. 让用户在一个项目对话中完成“需求 → Agent 执行 → 可预览版本 → 继续修改”。
2. 让 Agent 过程真实、可观察、可恢复，而不是前端定时动画。
3. 保证生成代码无法读取宿主数据、密钥或任意访问网络。
4. 保持单仓库、单部署单元，同时让前端、API、业务服务和数据访问边界清晰。
5. 同一套代码可以部署到 EdgeOne Makers 和 Vercel，不绑定平台专属服务。

## 2. 运行拓扑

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

浏览器只访问同源页面和 `/api/...`。DeepSeek 和 Supabase 的密钥只存在于服务端环境变量。生成应用在浏览器沙箱 iframe 中运行，不直接访问 Supabase 或 DeepSeek。

## 3. 技术栈

| 关注点 | 选择 |
| --- | --- |
| 框架 | Next.js 16 App Router |
| UI | React 19、TypeScript strict、Tailwind CSS 4 |
| 图标 | lucide-react |
| 校验 | Zod |
| 模型 | DeepSeek `deepseek-flash`，OpenAI-compatible chat completions |
| 数据库 | Supabase Postgres |
| 数据访问 | `@supabase/supabase-js`，仅服务端 service role |
| JS 语法校验 | `acorn` |
| HTML 组装 | `parse5` 或等价标准 HTML 解析器 |
| 测试 | Vitest、React Testing Library、Playwright |
| 包管理 | pnpm |
| 主部署 | EdgeOne Makers Free |
| 备用部署 | Vercel Hobby，函数区域 `hkg1` |

不引入独立后端框架、消息队列、Redis、ORM 或平台专属存储。MVP 的复杂度不需要这些组件。

## 4. 代码结构

```text
src/
  app/
    layout.tsx
    page.tsx
    api/
      health/route.ts
      projects/route.ts
      projects/[projectId]/route.ts
      projects/[projectId]/runs/route.ts
      projects/[projectId]/versions/[versionId]/restore/route.ts
  components/
    providers/
    preferences/
    layout/
    projects/
    chat/
    activity/
    versions/
    preview/
    source/
    ui/
  lib/
    contracts/
      project.ts
      run.ts
      version.ts
      events.ts
      errors.ts
    i18n/
      types.ts
      zh-CN.ts
      en-US.ts
      index.ts
      error-message.ts
    preferences.ts
  server/
    agent/
      pipeline.ts
      lead.ts
      architect.ts
      engineer.ts
      reviewer.ts
      prompts.ts
      repair.ts
      validate-output.ts
    llm/
      deepseek.ts
      json.ts
    preview/
      assemble.ts
      sandbox.ts
    repositories/
      visitor-repository.ts
      project-repository.ts
      version-repository.ts
      run-repository.ts
      usage-repository.ts
    security/
      visitor-session.ts
      rate-limit.ts
      request-limits.ts
    services/
      project-service.ts
      run-service.ts
      version-service.ts
      stream.ts
  test/
    ...
supabase/
  migrations/
    0001_init.sql
docs/
```

依赖方向：

```text
components -> lib/contracts
app/api -> server/services -> server/repositories
server/services -> server/agent -> server/llm
server/preview -> lib/contracts
```

界面偏好约定：

- 工作台界面文案统一来自 `src/lib/i18n`；用户输入、项目名、Agent 消息正文、版本标题与摘要、已持久化运行事件和生成应用内部文本不自动翻译。
- `PreferencesProvider` 管理 `zh-CN`/`en-US`、`dark`/`light` 和 `sidebarCollapsed`；`src/lib/preferences.ts` 定义 Cookie 名称、合法值与白名单解析。
- 三项界面偏好分别保存在 `mica_locale`、`mica_theme`、`mica_sidebar_collapsed`。Cookie 属性为 `Path=/; Max-Age=31536000; SameSite=Lax`，HTTPS 环境追加 `Secure`，不使用 `HttpOnly`；只保存界面状态，不包含密钥。
- 根布局读取 Cookie 输出初始 `<html lang>`、`data-theme` 和 `data-sidebar-collapsed>`；主题通过 `globals.css` 的 `@theme inline` 映射运行时 CSS 变量，生成应用 iframe 保持独立的文档样式。
- 左侧项目栏默认展开 `248px`，收缩后为 `64px`；仅适配桌面端。

禁止：

- `components` 导入 `server`。
- `app/api` 直接写 SQL 或调用 DeepSeek。
- `server` 导入 React 组件。
- 客户端 bundle 出现 `SUPABASE_SERVICE_ROLE_KEY` 或 `DEEPSEEK_API_KEY`。

## 5. 数据模型

所有表启用 RLS。由于浏览器不直接访问 Supabase，默认不创建匿名访问策略；服务端使用 service role。

### 5.1 visitors

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid PK | 访客内部 ID |
| token_hash | text unique not null | HMAC-SHA256(visitor token, secret) |
| created_at | timestamptz | 创建时间 |

不保存原始访客令牌。

### 5.2 projects

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid PK | 项目 ID |
| visitor_id | uuid FK visitors | 所有者 |
| name | text not null | 项目名 |
| created_at | timestamptz | 创建时间 |
| updated_at | timestamptz | 更新时间 |

索引：`(visitor_id, updated_at desc)`。

### 5.3 versions

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid PK | 版本 ID |
| project_id | uuid FK projects | 所属项目 |
| number | int not null | 项目内递增版本号 |
| title | text not null | 版本标题 |
| summary | text not null | 变更摘要 |
| parent_version_id | uuid null | 父版本 |
| files | jsonb not null | `{ "index.html": "...", "styles.css": "...", "app.js": "..." }` |
| source_run_id | uuid null | 产生该版本的运行 |
| created_at | timestamptz | 创建时间 |

唯一约束：`(project_id, number)`。索引：`(project_id, created_at desc)`。

### 5.4 runs

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid PK | 运行 ID |
| project_id | uuid FK projects | 所属项目 |
| user_message | text not null | 用户输入 |
| base_version_id | uuid null | 修改时基于的版本 |
| status | text not null | `running`、`completed`、`failed`、`interrupted` |
| current_stage | text null | `lead`、`architect`、`engineer`、`reviewer`、`validate`、`save` |
| error_code | text null | 稳定错误码 |
| error_message | text null | 可读错误 |
| version_id | uuid null | 成功后产生的版本 |
| created_at | timestamptz | 创建时间 |
| updated_at | timestamptz | 更新时间 |
| completed_at | timestamptz null | 完成时间 |

索引：`(project_id, created_at desc)`。

### 5.5 run_events

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | bigint PK | 事件 ID |
| run_id | uuid FK runs | 所属运行 |
| sequence | int not null | 运行内顺序 |
| agent | text not null | `lead`、`architect`、`engineer`、`reviewer`、`system` |
| type | text not null | `stage_started`、`stage_completed`、`activity`、`message`、`error` |
| title | text not null | 显示标题 |
| detail | jsonb not null default '{}' | 结构化详情 |
| created_at | timestamptz | 创建时间 |

唯一约束：`(run_id, sequence)`。

### 5.6 usage_counters

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| visitor_id | uuid FK visitors | 访客 |
| period_date | date not null | 自然日 |
| count | int not null | 已用次数 |

主键：`(visitor_id, period_date)`。

## 6. API 契约

所有请求和响应都是 JSON，除了运行流使用 NDJSON。错误格式：

```json
{ "error": { "code": "RATE_LIMITED", "message": "今日生成次数已用完" } }
```

### 6.1 GET /api/health

返回 `{ "ok": true }`。不暴露内部配置。

### 6.2 GET /api/projects

返回当前访客的项目摘要数组。

### 6.3 POST /api/projects

请求：

```json
{ "prompt": "做一个记账系统", "name": "记账系统" }
```

行为：创建项目，不调用模型。返回 `{ "project": { "id": "...", "name": "..." } }`。

### 6.4 GET /api/projects/:projectId

返回：

```json
{
  "project": { "id": "...", "name": "...", "createdAt": "...", "updatedAt": "..." },
  "versions": [{ "id": "...", "number": 1, "title": "...", "summary": "...", "files": {}, "createdAt": "..." }],
  "runs": [{ "id": "...", "userMessage": "...", "status": "completed", "versionId": "...", "events": [] }]
}
```

只返回当前访客拥有的项目。找不到和无权限统一返回 404，避免枚举。

### 6.5 PATCH /api/projects/:projectId

请求：`{ "name": "新名称" }`。返回更新后的项目。

### 6.6 DELETE /api/projects/:projectId

删除项目及其版本、运行和事件。返回 204。

### 6.7 POST /api/projects/:projectId/runs

请求：

```json
{ "prompt": "把主题改成绿色", "baseVersionId": "可选" }
```

响应：`application/x-ndjson`，每个事件一行。

### 6.8 POST /api/projects/:projectId/versions/:versionId/restore

行为：复制目标版本文件，创建新版本，标题为“回退到版本 N”。返回新版本。

## 7. 运行流事件

事件顺序：

```json
{"type":"run","runId":"...","status":"running","stage":"lead"}
{"type":"stage","agent":"lead","status":"started","title":"分析需求"}
{"type":"activity","agent":"lead","title":"读取当前项目","detail":{"baseVersionId":null}}
{"type":"delta","agent":"lead","stage":"lead","content":"构建一个……"}
{"type":"stage","agent":"lead","status":"completed","title":"任务简报已生成"}
{"type":"message","agent":"lead","content":"...","activity":[...]}
{"type":"stage","agent":"architect","status":"started","title":"规划文件"}
{"type":"stage","agent":"engineer","status":"started","title":"编写代码"}
{"type":"stage","agent":"reviewer","status":"started","title":"检查结果"}
{"type":"version","version":{"id":"...","number":2,"title":"..."}}
{"type":"run","status":"completed","versionId":"..."}
```

失败：

```json
{"type":"error","code":"MODEL_TIMEOUT","stage":"engineer","message":"模型响应超时，请重试"}
{"type":"run","status":"failed","stage":"engineer"}
```

客户端必须忽略未知事件类型，向前兼容。阶段事件、活动、消息、版本和错误等持久事件立即发送到客户端，同时预先分配递增序号并并发写入 `run_events`；流关闭前等待全部持久化请求完成，刷新后可以从 `run_events` 按序号恢复时间线。这样数据库写入延迟不会阻塞模型调用和首批文本输出，也不会拖长流关闭时间。

正常运行流必须以 `status` 为 `completed`、`failed` 或 `interrupted` 的终止 `run` 事件结束。若连接提前 EOF 且未收到终止事件，客户端提示“运行流提前结束”，并刷新项目详情以收敛服务端最终状态。

`delta` 是瞬时事件，用于把 DeepSeek 返回的模型文本增量实时传给客户端：

- `delta.content` 是从当前阶段 JSON 输出中提取的可见文本增量，不是完整 JSON 片段。
- `delta.reset: true` 表示丢弃该 Agent 当前临时文本，用于模型输出校验失败后的重试。
- `delta` 不写入 `run_events`，避免数据库膨胀；阶段结束后仍发送并落库最终 `message`。
- 客户端按 Agent 累积 `delta`，收到同一阶段的 `stage started` 或最终 `message` 时清空临时文本。
- 模型在流中失败时只重试一次；如果已经向客户端发送过可见增量，先发送 `delta.reset` 清空临时文本，再输出重试后的增量，避免重复展示。

## 8. Agent 管线

### 8.1 Lead

输入：用户消息、项目名、当前版本摘要、当前文件列表。

输出：

```json
{
  "taskType": "create",
  "brief": "构建一个……",
  "acceptanceCriteria": ["可以……", "……"],
  "versionTitle": "记账系统"
}
```

Lead 不写代码。它负责范围、约束和验收标准。

### 8.2 Architect

输入：Lead 简报、当前版本文件。

输出：

```json
{
  "approach": "单页多视图……",
  "filePlan": [
    { "path": "index.html", "action": "create", "purpose": "应用外壳" },
    { "path": "styles.css", "action": "create", "purpose": "布局与主题" },
    { "path": "app.js", "action": "create", "purpose": "状态和交互" }
  ],
  "stateModel": "……",
  "risks": ["……"]
}
```

修改任务时，Architect 必须说明保留哪些文件、更新哪些文件。

### 8.3 Engineer

输入：Lead 简报、Architect 计划、当前完整文件。

输出：

```json
{
  "files": [
    { "path": "index.html", "content": "<!doctype html>..." },
    { "path": "styles.css", "content": "..." },
    { "path": "app.js", "content": "..." }
  ],
  "changeSummary": "……",
  "versionTitle": "……"
}
```

Engineer 始终返回完整文件，不返回 diff。这样服务端可以做完整校验，也避免补丁应用失败。

### 8.4 Reviewer

输入：Lead 简报、Architect 计划、Engineer 文件、确定性校验结果。

输出：

```json
{
  "approved": true,
  "summary": "……",
  "issues": []
}
```

如果不通过：

```json
{
  "approved": false,
  "summary": "……",
  "issues": [
    { "severity": "blocker", "file": "app.js", "message": "……" }
  ]
}
```

只有 `blocker` 触发修复。`warning` 记录但不阻塞。

### 8.5 修复

最多一次模型辅助修复：

1. Engineer 根据 Reviewer issues 和当前文件返回修复后的完整文件。
2. 确定性校验再次运行。
3. Reviewer 再次检查。
4. 仍不通过则运行失败，不保存版本。

确定性校验失败也进入同一条修复路径，但最多一次。

## 9. 确定性校验

在保存版本前执行：

1. Zod 校验 Engineer 输出结构。
2. 文件集合必须恰好是 `index.html`、`styles.css`、`app.js`。
3. 单文件不超过 60 KB，总大小不超过 120 KB。
4. `index.html` 必须存在且非空。
5. 使用 `acorn` 解析 `app.js`，`ecmaVersion: "latest"`、`sourceType: "script"`。
6. 禁止外部资源：
   - `<script src=...>`、`<link ... href="http...">`、`<img src="http...">`；
   - CSS `@import` 和 `url(http...)`；
   - `fetch(`、`XMLHttpRequest`、`WebSocket`、`EventSource`、`navigator.sendBeacon`；
   - `import(`、`require(`。
7. 禁止 `app.js` 包含 `</script`，禁止 `styles.css` 包含 `</style`，避免内联组装时截断。
8. 生成 HTML 不允许 `http://` 或 `https://` 的资源引用。文本内容中的普通链接可以保留，但 `src`、`href`、`url()` 不允许外链。

校验器返回结构化问题：

```json
{ "ok": false, "issues": [{ "code": "EXTERNAL_RESOURCE", "file": "index.html", "message": "..." }] }
```

## 10. 预览组装与沙箱

### 10.1 组装

`index.html` 不能直接用 `srcdoc` 引用同目录的 `styles.css` 和 `app.js`，因此服务端或客户端需要组装单文档：

1. 用标准 HTML 解析器解析 `index.html`。
2. 删除所有外部 `<link>` 和 `<script src>`（校验阶段已禁止，组装阶段再次防御）。
3. 在 `</head>` 前插入 `<style>` 和 `styles.css` 内容。
4. 在 `</body>` 前插入 `<script>` 和 `app.js` 内容。
5. 在 `<head>` 开头注入 CSP：

```html
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none';">
```

6. 将结果作为 `srcDoc` 传给 iframe。

### 10.2 iframe

```tsx
<iframe
  title="生成应用预览"
  sandbox="allow-scripts allow-forms"
  srcDoc={previewDocument}
/>
```

不添加 `allow-same-origin`、`allow-top-navigation`、`allow-popups`。生成脚本运行在 opaque origin，无法读取宿主 Cookie、localStorage 或 DOM。

### 10.3 运行时错误

MVP 可以在生成 HTML 中注入一段只负责错误上报的脚本：

```js
window.addEventListener("error", (event) => {
  parent.postMessage({ source: "mica-preview", type: "runtime-error", message: String(event.message) }, "*");
});
```

宿主只接受 `event.source === iframe.contentWindow` 且 `origin === "null"` 的消息。P1 再把错误写入运行事件并提供 Resolve。

## 11. 安全设计

### 11.1 访客会话

- Cookie 名：`mica_visitor`。
- 值：32 字节随机数，base64url。
- 属性：`HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000`，生产环境加 `Secure`。
- 服务端计算 `HMAC-SHA256(token, VISITOR_HASH_SECRET)`，只存 hash。
- 数据库查询始终带 `visitor_id`。

### 11.2 输入限制

- JSON body 最大 64 KB。
- `prompt` 最长 4000 字符。
- `name` 最长 80 字符。
- `baseVersionId` 必须是 UUID，且属于当前项目。
- 拒绝未知字段，避免 mass assignment。

### 11.3 限流与成本

- 每位访客每日默认 20 次生成。
- 全站每日默认 200 次，作为公开 Demo 的安全上限。
- 使用 `usage_counters` 原子扣减。
- 超限返回 `429 RATE_LIMITED`，不调用模型。

### 11.4 模型调用

- Base URL：`https://api.deepseek.com`。
- Model：`deepseek-flash`。
- 关闭 thinking，使用 `response_format: { "type": "json_object" }`。
- 使用 `stream: true` 接收 DeepSeek SSE，逐块解析 `delta.content` 并累积完整 JSON。
- 在流式解析成功后执行 `parseJsonText` 和阶段 Zod schema 校验，再进入下一阶段或保存版本。
- 单次调用超时 90 秒。
- `max_tokens` 按阶段设置，Engineer 最大。
- 只对 408、409、429、5xx 和网络错误重试一次，指数退避。
- 客户端中止请求时，通过 `AbortSignal` 同步中止上游 DeepSeek 请求，并把运行标记为 `interrupted`。
- 不把 API Key 写入日志或错误响应。

### 11.5 日志

- 记录 runId、projectId、stage、耗时、错误码。
- 不记录 prompt 全文、模型完整输出、Cookie、API Key。

## 12. 错误模型

| code | HTTP | 场景 |
| --- | --- | --- |
| INVALID_REQUEST | 400 | Zod 校验失败 |
| NOT_FOUND | 404 | 项目不存在或不属于当前访客 |
| RATE_LIMITED | 429 | 访客或全站额度用尽 |
| MODEL_TIMEOUT | 502 | DeepSeek 超时 |
| MODEL_UNAVAILABLE | 502 | DeepSeek 5xx 或网络失败 |
| INVALID_MODEL_OUTPUT | 502 | JSON 或 schema 不合法 |
| VALIDATION_FAILED | 422 | 生成文件未通过确定性校验 |
| REVIEW_REJECTED | 422 | Reviewer 两次拒绝 |
| PREVIEW_ASSEMBLY_FAILED | 500 | HTML 组装失败 |
| INTERNAL_ERROR | 500 | 未分类错误 |

流式运行中，错误通过 NDJSON `error` 事件返回，随后发送 `run failed`。

## 13. 部署

### 13.1 环境变量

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

不使用任何 `NEXT_PUBLIC_` 密钥变量。

### 13.2 EdgeOne Makers

1. 导入 GitHub 仓库。
2. 构建命令 `pnpm build`，输出目录 `.next`。
3. 配置环境变量。
4. 在项目根目录保留 `edgeone.json`，将 Node.js Cloud Functions 的 `maxDuration` 设为平台允许的 `120` 秒；平台默认仅 30 秒。运行 Route Handler 同步导出 `maxDuration = 120`，供支持的部署平台读取。
5. 部署后检查：
   - 页面和 `/api/health` 可访问；
   - NDJSON 流能持续输出；
   - 90 秒模型调用不会被平台提前中断；
   - 中国大陆网络实测。
6. 如果流式响应或超时限制不满足，临时把 Vercel 作为主链接，并记录原因。

### 13.3 Vercel 备用

1. 导入同一仓库。
2. 函数区域设为 `hkg1`。
3. 配置相同环境变量。
4. 不使用 Vercel 专属存储、Cron 或队列。

## 14. 可观测性

MVP 不接入第三方监控。使用结构化 `console.error` 和 `run_events`：

- 每次运行记录阶段耗时。
- 失败记录稳定错误码和阶段。
- 项目详情页可以展开失败事件。
- 部署平台日志只保留必要字段。

## 15. 测试策略

### 15.1 单元测试

- Zod 契约接受合法输入、拒绝未知字段和超长输入。
- 访客令牌 hash 稳定，原始令牌不落库。
- 确定性校验器拦截外部脚本、`fetch`、语法错误、超限文件。
- 预览组装正确内联 CSS/JS，并注入 CSP。
- 版本号在并发下不重复（通过数据库 RPC 或事务测试）。

### 15.2 集成测试

- 使用模拟 DeepSeek 客户端跑完整管线。
- 模拟非法 JSON、Reviewer 拒绝、修复成功、修复失败。
- 验证失败不创建版本。
- 验证访客 A 无法读取访客 B 的项目。
- 验证限流在超限时不调用模型。

### 15.3 端到端测试

- 创建项目 → 输入需求 → 看到活动卡 → 看到版本卡 → 预览可交互。
- 继续修改 → 产生新版本 → 旧版本仍可打开。
- 回退 → 创建复制版本。
- 刷新页面 → 项目、对话、版本仍然存在。
- 生成脚本无法读取宿主 Cookie。

## 16. 关键取舍

1. **完整文件而不是 diff**：牺牲少量 Token，换取可校验、可回退和实现简单。
2. **模型 Reviewer + 确定性校验**：模型负责语义，代码负责安全底线。
3. **同步 NDJSON 流而不是后台队列**：MVP 不引入队列；刷新后中断运行可重试。
4. **单仓库而不是前后端分离部署**：减少 CORS、Cookie、双部署和跨境域名问题。
5. **浏览器端系统而不是任意后端**：在 6–8 小时内保证可运行、可预览、可安全隔离。

## 17. 已知风险

| 风险 | 影响 | 缓解 |
| --- | --- | --- |
| EdgeOne 流式响应或超时限制 | 生成中断 | 部署后立即实测；保留 Vercel 备用链接 |
| DeepSeek 输出非法 JSON | 运行失败 | JSON mode、Zod、一次修复、明确错误 |
| 生成代码质量不稳定 | 预览不可用 | Reviewer、确定性校验、版本回退 |
| 公开 Demo 被刷额度 | 成本失控 | 访客限流、全站上限、输入限制 |
| 生成脚本逃逸 | 安全风险 | 无 `allow-same-origin`、CSP、静态校验 |
| 生成应用需要真实外部数据 | 场景受限 | MVP 标注模拟数据；P1 受控工具桥接 |
