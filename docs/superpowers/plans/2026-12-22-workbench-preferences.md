# Mica 工作台国际化、主题与侧栏偏好实施计划

> **给执行代理：** 必须使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 按任务逐项执行。步骤使用复选框跟踪。每个任务先写失败测试，再实现，再运行 lint、类型检查、相关测试和生产构建；任务完成后按用户授权自动提交，push 和部署需用户明确确认。

**目标：** 为 Mica 桌面工作台增加中英文切换、深色/浅色（黑/白）主题切换，以及左侧项目栏收缩/展开能力，并保证三项偏好刷新后保持、无服务端水合闪烁、不破坏现有沙箱与 Agent 流程。

**架构：** 使用无第三方依赖的类型化字典和 `PreferencesProvider` 管理界面偏好。语言、主题和侧栏状态分别保存在可由客户端写入的 Cookie 中，Next.js 根布局在服务端读取 Cookie，直接输出正确的 `<html lang>`、`data-theme` 和初始侧栏状态；客户端切换时更新 Provider 状态、DOM 属性和 Cookie。主题通过 Tailwind CSS 4 的 `@theme inline` 映射到运行时 CSS 变量，避免重写全部组件类名。

**技术栈：** Next.js 16 App Router、React 19、TypeScript strict、Tailwind CSS 4、lucide-react、Vitest、React Testing Library、Playwright。

**规格：** `docs/PRD.md`、`docs/ARCHITECTURE.md`、`AGENTS.md` 和本文件“范围与交互决策”一节。

## 范围与交互决策

1. **国际化范围**
   - 支持 `zh-CN` 与 `en-US`，默认 `zh-CN`。
   - 翻译工作台界面：侧栏、对话区、活动卡、版本区、预览空状态、源码空状态、工具栏、对话框、内置错误文案、日期格式和初始示例提示词。
   - 用户输入、项目名、Agent 消息正文、版本标题与摘要、已持久化运行事件、生成应用内部文本属于用户内容或历史记录，切换语言时不自动翻译。
   - 英文模式下，点击“记账系统”或“休闲小游戏”示例时填入英文提示词；之后由模型按用户输入语言生成项目内容。
   - 本地化状态使用 Cookie `mica_locale`，值只能是 `zh-CN` 或 `en-US`。

2. **主题范围**
   - 支持 `dark`（石墨黑，默认）和 `light`（纸白）两套主题。
   - 保留暖橙色作为主要操作色；切换的是界面明暗，不是移除强调色。
   - 状态保存在 Cookie `mica_theme`，值只能是 `dark` 或 `light`。
   - 生成应用 iframe 内部样式不受宿主主题影响，预览容器继续使用浅色画布和白色卡片。

3. **侧栏范围**
   - 展开宽度保持 `248px`；收缩后为 `64px` 图标轨道。
   - 收缩状态保留：品牌图标、展开按钮、新建项目按钮、项目首字符按钮及项目选择能力。
   - 收缩状态隐藏项目名称、项目元信息、重命名/删除按钮和底部说明；展开后恢复。
   - 状态保存在 Cookie `mica_sidebar_collapsed`，值为 `0` 或 `1`，默认 `0`。
   - 仅适配桌面端，不新增移动端布局。

4. **全局控件位置**
   - 语言切换与主题切换作为图标按钮放在右侧工作区工具栏末尾，位于“复制错误”之后。
   - 语言按钮使用 `Languages` 图标；深色模式显示 `Sun`（切换为浅色），浅色模式显示 `Moon`（切换为深色）。
   - 侧栏收缩按钮位于侧栏头部；展开态使用 `PanelLeftClose`，收缩态使用 `PanelLeftOpen`。
   - 所有图标按钮必须保留 `aria-label` 和 `title`，悬停显示完整文案。

5. **Cookie 约定**
   - Cookie 名：`mica_locale`、`mica_theme`、`mica_sidebar_collapsed`。
   - 属性：`Path=/; Max-Age=31536000; SameSite=Lax`；HTTPS 环境追加 `Secure`。
   - 这些是界面偏好，不是密钥，不使用 `HttpOnly`。

## 文件结构

### 新增

- `src/lib/i18n/types.ts`：`Locale`、`AppMessages` 类型。
- `src/lib/i18n/zh-CN.ts`：完整中文界面字典。
- `src/lib/i18n/en-US.ts`：完整英文界面字典。
- `src/lib/i18n/index.ts`：字典映射、默认语言和 locale 解析。
- `src/lib/i18n/error-message.ts`：将错误映射为当前语言文案。
- `src/lib/preferences.ts`：偏好 Cookie 名称、合法值与解析函数。
- `src/components/providers/PreferencesProvider.tsx`：语言、主题和侧栏状态 Context。
- `src/components/preferences/LocaleToggle.tsx`：语言切换按钮。
- `src/components/preferences/ThemeToggle.tsx`：主题切换按钮。
- `tests/i18n/messages.test.ts`：字典完整性与格式化测试。
- `tests/client/preferences-provider.test.tsx`：语言、主题、侧栏状态与持久化测试。
- `tests/theme/css-tokens.test.ts`：主题 CSS 变量结构测试。
- `tests/client/theme-switch.test.tsx`：主题切换与 DOM/Cookie 测试。
- `tests/client/sidebar-collapse.test.tsx`：侧栏收缩、项目选择和持久化测试。
- `tests/e2e/preferences.spec.ts`：三种偏好刷新持久化的浏览器测试。

### 修改

- `src/app/layout.tsx`：读取偏好 Cookie，设置 `<html lang>`、`data-theme` 和 Provider 初始值。
- `src/app/globals.css`：运行时主题变量和收缩侧栏网格。
- `src/app/page.tsx`：接入偏好与工具栏按钮，传递侧栏收缩状态。
- `src/components/layout/AppShell.tsx`：根据侧栏状态应用布局类。
- `src/components/projects/ProjectSidebar.tsx`：中英文文案与收缩轨道模式。
- `src/components/chat/ChatPanel.tsx`、`Composer.tsx`、`AgentMessage.tsx`、`UserMessage.tsx`：中英文文案与本地化示例。
- `src/components/activity/ActivityCard.tsx`：本地化活动状态和辅助文案。
- `src/components/preview/PreviewPane.tsx`、`src/components/source/SourcePane.tsx`：本地化空状态和错误前缀。
- `src/components/versions/VersionCard.tsx`、`VersionSelect.tsx`：本地化版本操作和日期。
- `src/lib/client/format.ts`：按 locale 格式化 Agent、状态和日期。
- `src/lib/client/ndjson.ts`：为流错误增加稳定错误码。
- `src/hooks/useProject.ts`、`src/hooks/useRunStream.ts`：使用当前语言映射错误。
- `src/components/ui/Button.tsx`：移除固定红色文字类，改用主题化 `text-danger`。
- `README.md`、`docs/PRD.md`、`docs/ARCHITECTURE.md`、`docs/verification/README.md`：记录需求、实现与验证。

---

### Task 1：共享偏好基础与中英文切换

**目标：** 建立类型化字典、三项偏好的完整 Provider/Cookie 基础、语言切换按钮和服务端首屏读取，并将工作台全部界面文案接入字典。

**文件：**

- 创建：`src/lib/i18n/types.ts`
- 创建：`src/lib/i18n/zh-CN.ts`
- 创建：`src/lib/i18n/en-US.ts`
- 创建：`src/lib/i18n/index.ts`
- 创建：`src/lib/i18n/error-message.ts`
- 创建：`src/lib/preferences.ts`
- 创建：`src/components/providers/PreferencesProvider.tsx`
- 创建：`src/components/preferences/LocaleToggle.tsx`
- 创建：`tests/i18n/messages.test.ts`
- 创建：`tests/client/preferences-provider.test.tsx`
- 修改：`src/app/layout.tsx`、`src/app/page.tsx`、`src/components/**`、`src/hooks/**`、`src/lib/client/format.ts`、`src/lib/client/ndjson.ts`

**接口：**

```ts
export type Locale = "zh-CN" | "en-US";
export type Theme = "dark" | "light";

export interface PreferencesContextValue {
  locale: Locale;
  messages: AppMessages;
  theme: Theme;
  sidebarCollapsed: boolean;
  setLocale(locale: Locale): void;
  toggleLocale(): void;
  setTheme(theme: Theme): void;
  toggleTheme(): void;
  setSidebarCollapsed(collapsed: boolean): void;
  toggleSidebar(): void;
}
```

- [x] **步骤 1：先更新需求文档**

在 `docs/PRD.md` 的页面与功能需求中补充：工作台支持中英文界面切换、深色/浅色主题切换和项目栏收起/展开；历史内容与生成应用正文不自动翻译。同步在 `docs/ARCHITECTURE.md` 的代码结构与安全说明中记录三个非敏感偏好 Cookie。

提交前确认文档描述与本节“范围与交互决策”一致。

- [x] **步骤 2：写失败测试**

创建 `tests/i18n/messages.test.ts`：

```ts
import { describe, expect, it } from "vitest";
import { getMessages, isLocale } from "@/lib/i18n";
import {
  DEFAULT_LOCALE,
  parseLocaleCookie,
} from "@/lib/preferences";

describe("国际化字典", () => {
  it("默认语言为中文并识别中英文", () => {
    expect(DEFAULT_LOCALE).toBe("zh-CN");
    expect(isLocale("zh-CN")).toBe(true);
    expect(isLocale("en-US")).toBe(true);
    expect(isLocale("fr-FR")).toBe(false);
    expect(parseLocaleCookie("en-US")).toBe("en-US");
    expect(parseLocaleCookie("invalid")).toBe("zh-CN");
  });

  it("中英文字典包含相同的导航与错误文案", () => {
    const zh = getMessages("zh-CN");
    const en = getMessages("en-US");

    expect(zh.sidebar.newProject).toBe("新建项目");
    expect(en.sidebar.newProject).toBe("New project");
    expect(zh.chat.examples.accounting).toContain("记账系统");
    expect(en.chat.examples.accounting).toContain("expense tracker");
    expect(zh.errors.codes.RATE_LIMITED).toBe("今日生成次数已用完");
    expect(en.errors.codes.RATE_LIMITED).toContain("limit");
  });
});
```

创建 `tests/client/preferences-provider.test.tsx`：

```tsx
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { PreferencesProvider, usePreferences } from "@/components/providers/PreferencesProvider";
import { LocaleToggle } from "@/components/preferences/LocaleToggle";

function Sample() {
  const { messages } = usePreferences();
  return <p>{messages.sidebar.newProject}</p>;
}

describe("语言切换", () => {
  beforeEach(() => {
    document.cookie = "mica_locale=; Max-Age=0; Path=/";
    document.documentElement.lang = "zh-CN";
  });

  it("切换英文后更新界面、html lang 和 Cookie", async () => {
    render(
      <PreferencesProvider
        initialLocale="zh-CN"
        initialTheme="dark"
        initialSidebarCollapsed={false}
      >
        <LocaleToggle />
        <Sample />
      </PreferencesProvider>
    );

    expect(screen.getByText("新建项目")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "切换为英文" }));

    expect(await screen.findByText("New project")).toBeVisible();
    expect(document.documentElement.lang).toBe("en-US");
    expect(document.cookie).toContain("mica_locale=en-US");
    expect(
      screen.getByRole("button", { name: "Switch to Chinese" })
    ).toBeVisible();
  });
});
```

运行：

```powershell
pnpm test -- tests/i18n/messages.test.ts tests/client/preferences-provider.test.tsx
```

预期：因为 i18n 与 Provider 文件尚不存在而失败。

- [x] **步骤 3：实现字典类型与两份完整字典**

`src/lib/i18n/types.ts`：

```ts
import type { ErrorCode } from "@/lib/contracts/errors";
import type { RunStatus } from "@/lib/contracts/run";

export type Locale = "zh-CN" | "en-US";

export interface AppMessages {
  common: {
    system: string;
    you: string;
    status: Record<RunStatus, string>;
    versionNumber(number: number): string;
    versionWithTitle(number: number, title: string): string;
    noVersion: string;
  };
  sidebar: {
    subtitle: string;
    newProject: string;
    projects: string;
    loading: string;
    empty: string;
    rename: string;
    delete: string;
    footer: string;
    collapse: string;
    expand: string;
  };
  chat: {
    startTitle: string;
    startDescription: string;
    noRunsTitle: string;
    noRunsDescription: string;
    newProjectTitle: string;
    noVersionSelected: string;
    currentVersion(number: number, title: string): string;
    runRecord: string;
    currentRun: string;
    placeholderCreate: string;
    placeholderModify: string;
    inputHint: string;
    submit: string;
    stop: string;
    streaming: string;
    expandActivity: string;
    collapseActivity: string;
    noActivity: string;
    versionSaved: string;
    runStatus(status: string): string;
    examples: {
      accounting: string;
      game: string;
    };
  };
  preview: {
    generating: string;
    noVersion: string;
    currentStage(stage: string): string;
    emptyDescription: string;
    runtimeError(message: string): string;
    unknownError: string;
    iframeTitle: string;
  };
  source: {
    noSourceTitle: string;
    noSourceBody: string;
    files: string;
    selectFile: string;
  };
  versions: {
    label: string;
    choose: string;
    option(number: number, title: string): string;
    badge(number: number): string;
    preview: string;
    continue: string;
    restore: string;
  };
  workspace: {
    preview: string;
    source: string;
    viewAria: string;
    desktopWidth: string;
    tabletWidth: string;
    mobileWidth: string;
    refreshPreview: string;
    copyError: string;
    switchToEnglish: string;
    switchToChinese: string;
    switchToLight: string;
    switchToDark: string;
  };
  dialogs: {
    renameTitle: string;
    deleteConfirm: string;
  };
  errors: {
    operationFailed: string;
    noProject: string;
    runStopped: string;
    runFailed: string;
    requestFailed(status: number): string;
    streamInvalidJson: string;
    streamUnavailable: string;
    streamEndedEarly: string;
    codes: Record<ErrorCode, string>;
  };
}
```

`src/lib/i18n/zh-CN.ts`：

```ts
import type { AppMessages } from "./types";

export const zhCN: AppMessages = {
  common: {
    system: "系统",
    you: "你",
    status: {
      running: "运行中",
      completed: "已完成",
      failed: "失败",
      interrupted: "已中断",
    },
    versionNumber: (number) => `版本 ${number}`,
    versionWithTitle: (number, title) => `版本 ${number} · ${title}`,
    noVersion: "尚无版本",
  },
  sidebar: {
    subtitle: "AI 应用构建工作台",
    newProject: "新建项目",
    projects: "项目",
    loading: "正在加载项目…",
    empty: "还没有项目。输入一个想法开始构建。",
    rename: "重命名项目",
    delete: "删除项目",
    footer: "桌面工作台 · 匿名访客",
    collapse: "收起项目栏",
    expand: "展开项目栏",
  },
  chat: {
    startTitle: "从一个想法开始",
    startDescription:
      "描述你想构建的系统，Agent 团队会完成规划、编码、校验和版本交付。",
    noRunsTitle: "还没有运行记录",
    noRunsDescription: "描述修改需求并提交，开始第一次构建。",
    newProjectTitle: "新项目",
    noVersionSelected: "尚未选择版本",
    currentVersion: (number, title) =>
      `当前版本：版本 ${number} · ${title}`,
    runRecord: "运行记录",
    currentRun: "本次运行",
    placeholderCreate: "描述你想构建的系统",
    placeholderModify: "描述你想修改的内容…",
    inputHint: "Enter 提交 · Shift+Enter 换行",
    submit: "提交需求",
    stop: "停止生成",
    streaming: "正在输出",
    expandActivity: "展开活动",
    collapseActivity: "收起活动",
    noActivity: "暂无活动记录",
    versionSaved: "版本已保存",
    runStatus: (status) => `运行状态：${status}`,
    examples: {
      accounting:
        "做一个可以记录收支、分类筛选并查看月度汇总的记账系统。",
      game: "做一个可以移动、碰撞和计分的休闲小游戏。",
    },
  },
  preview: {
    generating: "正在生成预览…",
    noVersion: "尚未生成版本",
    currentStage: (stage) => `当前阶段：${stage}。完成后预览会自动加载。`,
    emptyDescription:
      "在左侧描述需求并提交，Agent 完成构建后会在这里显示可交互预览。",
    runtimeError: (message) => `预览运行错误：${message}`,
    unknownError: "未知错误",
    iframeTitle: "生成应用预览",
  },
  source: {
    noSourceTitle: "尚无可查看的源码",
    noSourceBody:
      "生成第一个版本后，可以在这里切换查看 index.html、styles.css 和 app.js。",
    files: "文件",
    selectFile: "选择源码文件",
  },
  versions: {
    label: "版本",
    choose: "选择版本",
    option: (number, title) => `版本 ${number} · ${title}`,
    badge: (number) => `版本 ${number}`,
    preview: "预览版本",
    continue: "从此版本继续",
    restore: "回退到此版本",
  },
  workspace: {
    preview: "预览",
    source: "源码",
    viewAria: "工作区视图",
    desktopWidth: "桌面宽度",
    tabletWidth: "平板宽度",
    mobileWidth: "手机宽度",
    refreshPreview: "刷新预览",
    copyError: "复制错误",
    switchToEnglish: "切换为英文",
    switchToChinese: "切回中文",
    switchToLight: "切换为浅色主题",
    switchToDark: "切换为深色主题",
  },
  dialogs: {
    renameTitle: "新的项目名称",
    deleteConfirm: "确定删除这个项目及其全部版本吗？此操作不可撤销。",
  },
  errors: {
    operationFailed: "操作失败，请重试",
    noProject: "未选择项目",
    runStopped: "运行已停止",
    runFailed: "运行失败，请重试",
    requestFailed: (status) => `请求失败（HTTP ${status}）`,
    streamInvalidJson: "运行流包含非法 JSON",
    streamUnavailable: "响应没有可读流",
    streamEndedEarly: "运行流提前结束",
    codes: {
      INVALID_REQUEST: "请求参数不合法",
      NOT_FOUND: "内容不存在或无权访问",
      RATE_LIMITED: "今日生成次数已用完",
      MODEL_TIMEOUT: "模型响应超时，请重试",
      MODEL_UNAVAILABLE: "模型服务暂时不可用",
      INVALID_MODEL_OUTPUT: "模型输出格式不合法",
      VALIDATION_FAILED: "生成结果未通过校验",
      REVIEW_REJECTED: "生成结果未通过审核",
      PREVIEW_ASSEMBLY_FAILED: "预览组装失败",
      INTERNAL_ERROR: "服务器开小差了",
    },
  },
};
```

`src/lib/i18n/en-US.ts` 使用同一 `AppMessages` 类型，英文文案固定为：

```ts
import type { AppMessages } from "./types";

export const enUS: AppMessages = {
  common: {
    system: "System",
    you: "You",
    status: {
      running: "Running",
      completed: "Completed",
      failed: "Failed",
      interrupted: "Interrupted",
    },
    versionNumber: (number) => `Version ${number}`,
    versionWithTitle: (number, title) => `Version ${number} · ${title}`,
    noVersion: "No versions yet",
  },
  sidebar: {
    subtitle: "AI app-building workbench",
    newProject: "New project",
    projects: "Projects",
    loading: "Loading projects…",
    empty: "No projects yet. Describe an idea to start building.",
    rename: "Rename project",
    delete: "Delete project",
    footer: "Desktop workbench · Anonymous visitor",
    collapse: "Collapse project sidebar",
    expand: "Expand project sidebar",
  },
  chat: {
    startTitle: "Start from an idea",
    startDescription:
      "Describe the system you want to build. The Agent team will plan, code, validate, and deliver a version.",
    noRunsTitle: "No runs yet",
    noRunsDescription:
      "Describe a change and submit it to start the first build.",
    newProjectTitle: "New project",
    noVersionSelected: "No version selected",
    currentVersion: (number, title) =>
      `Current version: Version ${number} · ${title}`,
    runRecord: "Run history",
    currentRun: "Current run",
    placeholderCreate: "Describe the system you want to build",
    placeholderModify: "Describe what you want to change…",
    inputHint: "Enter to submit · Shift+Enter for a new line",
    submit: "Submit request",
    stop: "Stop generation",
    streaming: "Streaming",
    expandActivity: "Expand activity",
    collapseActivity: "Collapse activity",
    noActivity: "No activity yet",
    versionSaved: "Version saved",
    runStatus: (status) => `Run status: ${status}`,
    examples: {
      accounting:
        "Build an expense tracker with income and expense records, category filters, and a monthly summary.",
      game:
        "Build a casual game with keyboard movement, collisions, and scoring.",
    },
  },
  preview: {
    generating: "Generating preview…",
    noVersion: "No version yet",
    currentStage: (stage) =>
      `Current stage: ${stage}. The preview will load automatically when complete.`,
    emptyDescription:
      "Describe a request on the left and submit it. The interactive preview will appear here after the Agent finishes building.",
    runtimeError: (message) => `Preview runtime error: ${message}`,
    unknownError: "Unknown error",
    iframeTitle: "Generated app preview",
  },
  source: {
    noSourceTitle: "No source code yet",
    noSourceBody:
      "After the first version is generated, switch between index.html, styles.css, and app.js here.",
    files: "Files",
    selectFile: "Select source file",
  },
  versions: {
    label: "Version",
    choose: "Select version",
    option: (number, title) => `Version ${number} · ${title}`,
    badge: (number) => `Version ${number}`,
    preview: "Preview version",
    continue: "Continue from this version",
    restore: "Restore this version",
  },
  workspace: {
    preview: "Preview",
    source: "Source",
    viewAria: "Workspace view",
    desktopWidth: "Desktop width",
    tabletWidth: "Tablet width",
    mobileWidth: "Mobile width",
    refreshPreview: "Refresh preview",
    copyError: "Copy error",
    switchToEnglish: "Switch to English",
    switchToChinese: "Switch to Chinese",
    switchToLight: "Switch to light theme",
    switchToDark: "Switch to dark theme",
  },
  dialogs: {
    renameTitle: "New project name",
    deleteConfirm:
      "Delete this project and all of its versions? This cannot be undone.",
  },
  errors: {
    operationFailed: "Something went wrong. Please try again.",
    noProject: "No project selected.",
    runStopped: "Generation stopped.",
    runFailed: "Generation failed. Please try again.",
    requestFailed: (status) => `Request failed (HTTP ${status}).`,
    streamInvalidJson: "The run stream contains invalid JSON.",
    streamUnavailable: "The response has no readable stream.",
    streamEndedEarly: "The run stream ended unexpectedly.",
    codes: {
      INVALID_REQUEST: "Invalid request.",
      NOT_FOUND: "The requested item was not found or is not accessible.",
      RATE_LIMITED: "You have reached today's generation limit.",
      MODEL_TIMEOUT: "The model timed out. Please try again.",
      MODEL_UNAVAILABLE: "The model service is temporarily unavailable.",
      INVALID_MODEL_OUTPUT: "The model returned an invalid response.",
      VALIDATION_FAILED: "The generated result did not pass validation.",
      REVIEW_REJECTED: "The generated result did not pass review.",
      PREVIEW_ASSEMBLY_FAILED: "Failed to assemble the preview.",
      INTERNAL_ERROR: "Something went wrong on the server.",
    },
  },
};
```

`src/lib/i18n/index.ts`：

```ts
import { enUS } from "./en-US";
import { zhCN } from "./zh-CN";
import type { AppMessages, Locale } from "./types";

export const LOCALES: readonly Locale[] = ["zh-CN", "en-US"];
export const DEFAULT_LOCALE: Locale = "zh-CN";

const dictionaries: Record<Locale, AppMessages> = {
  "zh-CN": zhCN,
  "en-US": enUS,
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && LOCALES.includes(value as Locale);
}

export function getMessages(locale: Locale): AppMessages {
  return dictionaries[locale];
}
```

- [x] **步骤 4：实现偏好 Cookie、Provider 与语言按钮**

`src/lib/preferences.ts` 一次性定义三项偏好常量、解析函数和 Context 类型，后续任务直接复用：

```ts
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n";
import type { AppMessages, Locale } from "@/lib/i18n/types";

export const LOCALE_COOKIE = "mica_locale";
export const THEME_COOKIE = "mica_theme";
export const SIDEBAR_COOKIE = "mica_sidebar_collapsed";

export type Theme = "dark" | "light";
export const DEFAULT_THEME: Theme = "dark";

export interface PreferencesContextValue {
  locale: Locale;
  messages: AppMessages;
  theme: Theme;
  sidebarCollapsed: boolean;
  setLocale(locale: Locale): void;
  toggleLocale(): void;
  setTheme(theme: Theme): void;
  toggleTheme(): void;
  setSidebarCollapsed(collapsed: boolean): void;
  toggleSidebar(): void;
}

export function parseLocaleCookie(value: string | undefined): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export function parseThemeCookie(value: string | undefined): Theme {
  return value === "light" ? "light" : "dark";
}

export function parseSidebarCollapsedCookie(
  value: string | undefined
): boolean {
  return value === "1";
}
```

`src/components/providers/PreferencesProvider.tsx`：

```tsx
"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { getMessages } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/types";
import {
  LOCALE_COOKIE,
  SIDEBAR_COOKIE,
  THEME_COOKIE,
} from "@/lib/preferences";
import type { PreferencesContextValue, Theme } from "@/lib/preferences";

const fallback: PreferencesContextValue = {
  locale: "zh-CN",
  messages: getMessages("zh-CN"),
  theme: "dark",
  sidebarCollapsed: false,
  setLocale: () => undefined,
  toggleLocale: () => undefined,
  setTheme: () => undefined,
  toggleTheme: () => undefined,
  setSidebarCollapsed: () => undefined,
  toggleSidebar: () => undefined,
};

const PreferencesContext = createContext<PreferencesContextValue>(fallback);

function writePreferenceCookie(name: string, value: string): void {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export function PreferencesProvider({
  initialLocale,
  initialTheme,
  initialSidebarCollapsed,
  children,
}: {
  initialLocale: Locale;
  initialTheme: Theme;
  initialSidebarCollapsed: boolean;
  children: ReactNode;
}) {
  const [locale, setLocale] = useState(initialLocale);
  const [theme, setTheme] = useState(initialTheme);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(initialSidebarCollapsed);

  useEffect(() => {
    document.documentElement.lang = locale;
    writePreferenceCookie(LOCALE_COOKIE, locale);
  }, [locale]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    writePreferenceCookie(THEME_COOKIE, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.sidebarCollapsed = sidebarCollapsed
      ? "true"
      : "false";
    writePreferenceCookie(SIDEBAR_COOKIE, sidebarCollapsed ? "1" : "0");
  }, [sidebarCollapsed]);

  const toggleLocale = useCallback(() => {
    setLocale((current) => (current === "zh-CN" ? "en-US" : "zh-CN"));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((current) => !current);
  }, []);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      locale,
      messages: getMessages(locale),
      theme,
      sidebarCollapsed,
      setLocale,
      toggleLocale,
      setTheme,
      toggleTheme,
      setSidebarCollapsed,
      toggleSidebar,
    }),
    [locale, sidebarCollapsed, theme, toggleLocale, toggleSidebar, toggleTheme]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext);
}
```

Provider 直接暴露三项偏好的完整状态和切换函数，无占位回调；Task 2 与 Task 3 分别负责对应视觉与布局实现。

`src/app/layout.tsx` 改为异步读取 Cookie：

```tsx
import { cookies } from "next/headers";
import { PreferencesProvider } from "@/components/providers/PreferencesProvider";
import {
  LOCALE_COOKIE,
  SIDEBAR_COOKIE,
  THEME_COOKIE,
  parseLocaleCookie,
  parseSidebarCollapsedCookie,
  parseThemeCookie,
} from "@/lib/preferences";

export default async function RootLayout({ children }: { children: ReactNode }) {
  const store = await cookies();
  const initialLocale = parseLocaleCookie(store.get(LOCALE_COOKIE)?.value);
  const initialTheme = parseThemeCookie(store.get(THEME_COOKIE)?.value);
  const initialSidebarCollapsed = parseSidebarCollapsedCookie(
    store.get(SIDEBAR_COOKIE)?.value
  );

  return (
    <html
      lang={initialLocale}
      data-theme={initialTheme}
      data-sidebar-collapsed={initialSidebarCollapsed ? "true" : "false"}
    >
      <body>
        <PreferencesProvider
          initialLocale={initialLocale}
          initialTheme={initialTheme}
          initialSidebarCollapsed={initialSidebarCollapsed}
        >
          {children}
        </PreferencesProvider>
      </body>
    </html>
  );
}
```

`src/components/preferences/LocaleToggle.tsx`：

```tsx
"use client";

import { Languages } from "lucide-react";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import { IconButton } from "@/components/ui/IconButton";

export function LocaleToggle() {
  const { locale, toggleLocale, messages } = usePreferences();
  const label =
    locale === "zh-CN"
      ? messages.workspace.switchToEnglish
      : messages.workspace.switchToChinese;

  return (
    <IconButton label={label} onClick={toggleLocale}>
      <Languages size={14} />
    </IconButton>
  );
}
```

- [x] **步骤 5：迁移界面文案与格式化函数**

按以下映射替换硬编码中文，所有组件通过 `usePreferences()` 取得 `messages`、`locale`：

| 文件 | 使用文案键 |
| --- | --- |
| `ProjectSidebar.tsx` | `common.versionWithTitle`、`common.noVersion`、`common.status`、`sidebar.*` |
| `ChatPanel.tsx` | `chat.*`、`chat.newProjectTitle`、`chat.noVersionSelected`、`chat.currentVersion` |
| `Composer.tsx` | `chat.placeholderCreate`、`chat.inputHint`、`chat.submit`、`chat.stop` |
| `AgentMessage.tsx` | `chat.streaming`、`agentLabel(agent, locale)` |
| `UserMessage.tsx` | `common.you` |
| `ActivityCard.tsx` | `chat.expandActivity`、`chat.collapseActivity`、`chat.noActivity`、`agentLabel(agent, locale)`、`statusLabel(status, locale)` |
| `PreviewPane.tsx` | `preview.*` |
| `SourcePane.tsx` | `source.*` |
| `VersionCard.tsx` | `versions.badge`、`versions.preview`、`versions.continue`、`versions.restore` |
| `VersionSelect.tsx` | `versions.label`、`versions.choose`、`versions.option` |
| `page.tsx` | `workspace.*`、`dialogs.*` |

`src/lib/client/format.ts` 改为：

```ts
import type { RunStatus } from "@/lib/contracts/run";
import { DEFAULT_LOCALE, getMessages } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/types";

export function agentLabel(agent: string, locale: Locale = DEFAULT_LOCALE): string {
  if (agent === "system") {
    return getMessages(locale).common.system;
  }

  const labels: Record<string, string> = {
    lead: "Lead",
    architect: "Architect",
    engineer: "Engineer",
    reviewer: "Reviewer",
  };

  return labels[agent] ?? agent;
}

export function statusLabel(
  status: RunStatus,
  locale: Locale = DEFAULT_LOCALE
): string {
  return getMessages(locale).common.status[status];
}

export function formatDateTime(
  iso: string,
  locale: Locale = DEFAULT_LOCALE
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
```

`ChatPanel.tsx` 中把示例数组改为从字典读取：

```tsx
const { locale, messages } = usePreferences();
const examples = [
  messages.chat.examples.accounting,
  messages.chat.examples.game,
];
```

在 `page.tsx` 的工作区工具栏右端、复制错误按钮之后加入：

```tsx
<LocaleToggle />
```

使用 `window.prompt` 与 `window.confirm` 时分别改为：

```ts
window.prompt(messages.dialogs.renameTitle, current?.name ?? "");
window.confirm(messages.dialogs.deleteConfirm);
```

- [x] **步骤 6：为客户端与 API 错误增加稳定映射**

在 `src/lib/client/ndjson.ts` 增加：

```ts
export type RunStreamErrorCode =
  | "INVALID_JSON"
  | "NO_BODY"
  | "ENDED_EARLY";

export class RunStreamError extends Error {
  constructor(
    public readonly code: RunStreamErrorCode,
    message: string
  ) {
    super(message);
    this.name = "RunStreamError";
  }
}
```

将三个 `throw new Error(...)` 分别替换为 `new RunStreamError("INVALID_JSON", "运行流包含非法 JSON")`、`"NO_BODY"`、`"ENDED_EARLY"`，保留现有中文 `message` 以兼容旧测试。

创建 `src/lib/i18n/error-message.ts`：

```ts
import { ApiError } from "@/lib/client/api";
import { RunStreamError } from "@/lib/client/ndjson";
import { ErrorCodeSchema } from "@/lib/contracts/errors";
import type { AppMessages } from "./types";

export function localizeError(error: unknown, messages: AppMessages): string {
  if (error instanceof ApiError) {
    const parsed = ErrorCodeSchema.safeParse(error.code);
    if (parsed.success) return messages.errors.codes[parsed.data];
    return messages.errors.requestFailed(error.status);
  }

  if (error instanceof RunStreamError) {
    switch (error.code) {
      case "INVALID_JSON":
        return messages.errors.streamInvalidJson;
      case "NO_BODY":
        return messages.errors.streamUnavailable;
      case "ENDED_EARLY":
        return messages.errors.streamEndedEarly;
    }
  }

  return error instanceof Error && error.message
    ? error.message
    : messages.errors.operationFailed;
}
```

`useProject.ts` 和 `useRunStream.ts` 通过 `usePreferences()` 取得 `messages`，把固定中文错误替换为 `localizeError(error, messages)`、`messages.errors.noProject`、`messages.errors.runStopped`、`messages.errors.runFailed`；所有使用 `messages` 的 `useCallback` 都加入依赖数组。

在 `tests/client/ndjson.test.ts` 补充：

```ts
it("提前结束时抛出带稳定错误码的 RunStreamError", async () => {
  const response = responseOf([
    `{"type":"run","runId":"${uuid}","status":"running","stage":"lead"}\n`,
  ]);
  await expect(
    readNdjsonStream(response, () => undefined, { requireTerminalRun: true })
  ).rejects.toMatchObject({ code: "ENDED_EARLY" });
});
```

- [x] **步骤 7：运行验证并做中英文双页面检查**

```powershell
pnpm test -- tests/i18n/messages.test.ts tests/client/preferences-provider.test.tsx tests/client/ndjson.test.ts
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

在 `1280x800` 浏览器中分别检查默认中文和点击语言按钮后的英文界面：

- `document.documentElement.lang` 分别为 `zh-CN` 和 `en-US`；
- 页面无残留中文界面标签，用户内容和版本数据保持原文；
- 刷新后语言保持；
- 控制台错误 0、页面异常 0、无横向溢出；
- 保存 `docs/verification/screenshots/i18n-en-1280x800.png`。

- [x] **步骤 8：更新验证记录并提交**

更新 `README.md`、`docs/verification/README.md` 和 `docs/DEPLOYMENT.md`（说明偏好 Cookie 不是密钥），执行：

```powershell
git add src tests docs README.md
git commit -m "feat(i18n): 支持中英文切换"
```

---

### Task 2：深色与浅色主题切换

**目标：** 将固定石墨配色重构为运行时主题变量，支持深色/浅色切换、Cookie 持久化、无闪烁首屏和可访问的工具栏按钮。

**文件：**

- 修改：`src/app/globals.css`
- 修改：`src/app/page.tsx`
- 修改：`src/components/ui/Button.tsx`
- 修改：`src/components/chat/ChatPanel.tsx`
- 修改：`src/components/preview/PreviewPane.tsx`
- 创建：`src/components/preferences/ThemeToggle.tsx`
- 创建：`tests/client/theme-switch.test.tsx`
- 创建：`tests/theme/css-tokens.test.ts`

**接口：**

```ts
export type Theme = "dark" | "light";
export const THEME_COOKIE = "mica_theme";
export function parseThemeCookie(value: string | undefined): Theme;
```

- [x] **步骤 1：写失败测试**

`tests/client/theme-switch.test.tsx`：

```tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { PreferencesProvider } from "@/components/providers/PreferencesProvider";
import { ThemeToggle } from "@/components/preferences/ThemeToggle";

describe("主题切换", () => {
  beforeEach(() => {
    document.cookie = "mica_theme=; Max-Age=0; Path=/";
    document.documentElement.dataset.theme = "dark";
  });

  it("深色切换为浅色并写入 Cookie", async () => {
    render(
      <PreferencesProvider
        initialLocale="zh-CN"
        initialTheme="dark"
        initialSidebarCollapsed={false}
      >
        <ThemeToggle />
      </PreferencesProvider>
    );

    fireEvent.click(
      screen.getByRole("button", { name: "切换为浅色主题" })
    );

    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.cookie).toContain("mica_theme=light");
    expect(
      screen.getByRole("button", { name: "切换为深色主题" })
    ).toBeVisible();
  });
});
```

`tests/theme/css-tokens.test.ts`：

```ts
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("主题 CSS 变量", () => {
  const css = readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");

  it("使用运行时主题映射并定义两套主题", () => {
    expect(css).toContain("@theme inline");
    expect(css).toContain(':root[data-theme="dark"]');
    expect(css).toContain(':root[data-theme="light"]');
    expect(css).toContain("--mica-graphite-950");
    expect(css).toContain("--mica-danger");
  });
});
```

运行并确认失败：

```powershell
pnpm test -- tests/client/theme-switch.test.tsx tests/theme/css-tokens.test.ts
```

- [x] **步骤 2：实现运行时主题 CSS**

将 `src/app/globals.css` 的固定 `@theme` 改为：

```css
@theme inline {
  --color-graphite-950: var(--mica-graphite-950);
  --color-graphite-900: var(--mica-graphite-900);
  --color-graphite-800: var(--mica-graphite-800);
  --color-graphite-700: var(--mica-graphite-700);
  --color-graphite-600: var(--mica-graphite-600);
  --color-graphite-300: var(--mica-graphite-300);
  --color-cream-100: var(--mica-cream-100);
  --color-ember-400: var(--mica-ember-400);
  --color-ember-500: var(--mica-ember-500);
  --color-ember-600: var(--mica-ember-600);
  --color-mint-300: var(--mica-mint-300);
  --color-mint-400: var(--mica-mint-400);
  --color-danger: var(--mica-danger);
  --color-canvas: var(--mica-canvas);
}

:root,
:root[data-theme="dark"] {
  color-scheme: dark;
  --mica-graphite-950: #121314;
  --mica-graphite-900: #191b1d;
  --mica-graphite-800: #232629;
  --mica-graphite-700: #33373b;
  --mica-graphite-600: #4a4f54;
  --mica-graphite-300: #9aa0a4;
  --mica-cream-100: #f2ede4;
  --mica-ember-400: #f08a4f;
  --mica-ember-500: #e8793a;
  --mica-ember-600: #c95f2a;
  --mica-mint-300: #a7ecd2;
  --mica-mint-400: #6fd6b0;
  --mica-danger: #f87171;
  --mica-canvas: #f5f1e8;
}

:root[data-theme="light"] {
  color-scheme: light;
  --mica-graphite-950: #f6f2e9;
  --mica-graphite-900: #fffdf8;
  --mica-graphite-800: #ece6dc;
  --mica-graphite-700: #d6cec1;
  --mica-graphite-600: #a79d8f;
  --mica-graphite-300: #665f56;
  --mica-cream-100: #211f1b;
  --mica-ember-400: #b44619;
  --mica-ember-500: #c95823;
  --mica-ember-600: #994116;
  --mica-mint-300: #0f5f48;
  --mica-mint-400: #167f60;
  --mica-danger: #b42318;
  --mica-canvas: #ebe6dc;
}
```

`body` 使用 `var(--mica-graphite-950)` 与 `var(--mica-cream-100)`；滚动条使用 `var(--mica-graphite-600)`。保留生成应用 iframe 的 `bg-white`。

将 `Button.tsx` 的 `text-red-200`、`ChatPanel.tsx` 的 `text-red-200`、`PreviewPane.tsx` 的 `text-red-900` 全部改为 `text-danger`，确保浅色主题下错误文本对比度足够。

- [x] **步骤 3：实现主题切换按钮并接入工具栏**

`src/components/preferences/ThemeToggle.tsx`：

```tsx
"use client";

import { Moon, Sun } from "lucide-react";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import { IconButton } from "@/components/ui/IconButton";

export function ThemeToggle() {
  const { theme, toggleTheme, messages } = usePreferences();
  const label =
    theme === "dark"
      ? messages.workspace.switchToLight
      : messages.workspace.switchToDark;

  return (
    <IconButton label={label} onClick={toggleTheme}>
      {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
    </IconButton>
  );
}
```

在 `page.tsx` 工具栏 `<LocaleToggle />` 后加入 `<ThemeToggle />`。

- [x] **步骤 4：运行验证与视觉检查**

```powershell
pnpm test -- tests/client/theme-switch.test.tsx tests/theme/css-tokens.test.ts
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

使用 `1280x800` 浏览器分别检查：

- 默认深色主题与浅色主题下侧栏、对话区、工具栏、预览空状态和源码区文字可读；
- 刷新后主题保持，首屏无明暗闪烁；
- 切回深色后颜色恢复；
- 生成应用 iframe 内部不受影响；
- 控制台错误 0、横向溢出 0；
- 保存深色/浅色截图：`docs/verification/screenshots/theme-dark-1280x800.png`、`docs/verification/screenshots/theme-light-1280x800.png`。

- [x] **步骤 5：更新验证记录并提交**

```powershell
git add src tests docs
git commit -m "feat(theme): 支持深浅主题切换"
```

---

### Task 3：左侧项目栏收缩与展开

**目标：** 支持 `248px` 展开态与 `64px` 图标轨道相互切换，保留项目选择、新建项目和键盘可访问性，并持久化状态。

**文件：**

- 修改：`src/app/globals.css`
- 修改：`src/app/page.tsx`
- 修改：`src/components/layout/AppShell.tsx`
- 修改：`src/components/projects/ProjectSidebar.tsx`
- 创建：`tests/client/sidebar-collapse.test.tsx`

**接口：**

```ts
export const SIDEBAR_COOKIE = "mica_sidebar_collapsed";
export function parseSidebarCollapsedCookie(
  value: string | undefined
): boolean;
```

```tsx
export function AppShell({
  sidebar,
  chat,
  workspace,
  sidebarCollapsed,
}: {
  sidebar: ReactNode;
  chat: ReactNode;
  workspace: ReactNode;
  sidebarCollapsed: boolean;
})
```

- [x] **步骤 1：写失败测试**

`tests/client/sidebar-collapse.test.tsx`：

```tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PreferencesProvider } from "@/components/providers/PreferencesProvider";
import { AppShell } from "@/components/layout/AppShell";
import { ProjectSidebar } from "@/components/projects/ProjectSidebar";
import { parseSidebarCollapsedCookie } from "@/lib/preferences";

const project = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "记账系统",
  createdAt: "2026-12-22T00:00:00.000Z",
  updatedAt: "2026-12-22T00:00:00.000Z",
  latestVersion: { number: 1, title: "初始版本" },
  latestRunStatus: "completed" as const,
};

describe("侧栏偏好", () => {
  beforeEach(() => {
    document.cookie = "mica_sidebar_collapsed=; Max-Age=0; Path=/";
  });

  it("解析侧栏 Cookie", () => {
    expect(parseSidebarCollapsedCookie("1")).toBe(true);
    expect(parseSidebarCollapsedCookie("0")).toBe(false);
    expect(parseSidebarCollapsedCookie(undefined)).toBe(false);
  });

  it("收缩后保留项目选择与新建入口", () => {
    const onToggle = vi.fn();
    const onSelect = vi.fn();
    render(
      <PreferencesProvider
        initialLocale="zh-CN"
        initialTheme="dark"
        initialSidebarCollapsed={false}
      >
        <ProjectSidebar
          projects={[project]}
          selectedProjectId={project.id}
          loading={false}
          collapsed
          onToggleCollapsed={onToggle}
          onSelect={onSelect}
          onCreate={vi.fn()}
          onRename={vi.fn()}
          onDelete={vi.fn()}
        />
      </PreferencesProvider>
    );

    expect(
      screen.getByRole("button", { name: "展开项目栏" })
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "新建项目" })
    ).toBeVisible();
    expect(screen.queryByText("项目")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "重命名项目" })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "记账系统" }));
    expect(onSelect).toHaveBeenCalledWith(project.id);
    fireEvent.click(screen.getByRole("button", { name: "展开项目栏" }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("AppShell 在收缩时应用布局类", () => {
    render(
      <AppShell
        sidebar={<aside>侧栏</aside>}
        chat={<section>对话</section>}
        workspace={<main>工作区</main>}
        sidebarCollapsed
      />
    );
    expect(screen.getByText("侧栏").parentElement).toHaveClass(
      "workbench-sidebar-collapsed"
    );
  });
});
```

运行并确认失败：

```powershell
pnpm test -- tests/client/sidebar-collapse.test.tsx
```

- [x] **步骤 2：实现布局与侧栏组件**

`AppShell.tsx`：

```tsx
export function AppShell({
  sidebar,
  chat,
  workspace,
  sidebarCollapsed,
}: {
  sidebar: ReactNode;
  chat: ReactNode;
  workspace: ReactNode;
  sidebarCollapsed: boolean;
}) {
  return (
    <div
      className={`workbench ${
        sidebarCollapsed ? "workbench-sidebar-collapsed" : ""
      }`}
      data-sidebar-collapsed={sidebarCollapsed ? "true" : "false"}
    >
      {sidebar}
      {chat}
      {workspace}
    </div>
  );
}
```

`globals.css` 增加：

```css
.workbench-sidebar-collapsed {
  grid-template-columns: 64px 400px minmax(0, 1fr);
}
```

`ProjectSidebar.tsx` 增加 props：

```ts
collapsed: boolean;
onToggleCollapsed: () => void;
```

展开态头部右侧加入：

```tsx
<IconButton
  label={messages.sidebar.collapse}
  onClick={onToggleCollapsed}
  className="ml-auto"
>
  <PanelLeftClose size={15} />
</IconButton>
```

收缩态结构：

```tsx
<aside className="flex min-h-0 flex-col items-center border-r border-graphite-800 bg-graphite-950">
  <div className="flex flex-col items-center gap-2 px-2 py-3">
    <div
      className="flex h-8 w-8 items-center justify-center rounded-md bg-ember-500 text-graphite-950"
      title="Mica"
    >
      <Boxes size={16} />
    </div>
    <IconButton
      label={messages.sidebar.expand}
      onClick={onToggleCollapsed}
    >
      <PanelLeftOpen size={15} />
    </IconButton>
  </div>

  <IconButton
    label={messages.sidebar.newProject}
    onClick={onCreate}
    className="mb-3 h-9 w-9 border border-ember-500 bg-ember-500 text-graphite-950 hover:bg-ember-400 hover:text-graphite-950"
  >
    <Plus size={16} />
  </IconButton>

  <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-1 overflow-y-auto px-2 pb-3">
    {loading ? (
      <Loader2 size={16} className="my-3 animate-spin text-graphite-300" aria-label={messages.sidebar.loading} />
    ) : null}
    {!loading && projects.length === 0 ? (
      <FolderOpen size={16} className="my-3 text-graphite-300" aria-label={messages.sidebar.empty} />
    ) : null}
    {projects.map((project) => {
      const selected = project.id === selectedProjectId;
      return (
        <button
          key={project.id}
          type="button"
          aria-label={project.name}
          title={project.name}
          aria-current={selected ? "page" : undefined}
          onClick={() => onSelect(project.id)}
          className={`flex h-10 w-10 items-center justify-center rounded-md border text-sm font-semibold transition-colors ${
            selected
              ? "border-graphite-600 bg-graphite-800 text-cream-100"
              : "border-transparent text-graphite-300 hover:bg-graphite-900 hover:text-cream-100"
          }`}
        >
          {project.name.trim().slice(0, 1).toUpperCase() || "•"}
        </button>
      );
    })}
  </div>
</aside>
```

展开态使用原有完整侧栏，并在头部增加收起按钮；收缩态不渲染项目标题、元信息、重命名/删除按钮与底部说明。

- [x] **步骤 3：接入工作台状态**

`page.tsx` 中：

```tsx
const { sidebarCollapsed, toggleSidebar } = usePreferences();

const sidebar = (
  <ProjectSidebar
    projects={project.projects}
    selectedProjectId={project.selectedProjectId}
    loading={project.loading}
    collapsed={sidebarCollapsed}
    onToggleCollapsed={toggleSidebar}
    onSelect={handleSelectProject}
    onCreate={handleNewProject}
    onRename={(projectId) => void handleRename(projectId)}
    onDelete={(projectId) => void handleDelete(projectId)}
  />
);

return (
  <AppShell
    sidebar={sidebar}
    chat={chat}
    workspace={workspace}
    sidebarCollapsed={sidebarCollapsed}
  />
);
```

- [x] **步骤 4：运行验证与布局截图**

```powershell
pnpm test -- tests/client/sidebar-collapse.test.tsx
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

在 `1280x800` 下验证：

- 默认展开宽度 `248px`；
- 点击收起后侧栏宽度 `64px`，对话区保持 `400px`，工作区未被挤出；
- 收缩态仍可点击项目徽标切换项目、点击加号新建项目；
- 刷新后保持收缩状态；
- 展开后项目名称、状态和重命名/删除入口恢复；
- 焦点环、`aria-label`、`title` 完整；
- 控制台错误 0、页面异常 0、横向溢出 0；
- 保存 `docs/verification/screenshots/sidebar-collapsed-1280x800.png`。

- [x] **步骤 5：更新验证记录并提交**

```powershell
git add src tests docs
git commit -m "feat(sidebar): 支持项目栏收缩与展开"
```

---

### Task 4：端到端偏好持久化与完整验收

**目标：** 用真实浏览器把三项偏好组合验证，确保同一 Cookie 状态下刷新后全部保持，并通过完整质量门禁。

**文件：**

- 创建：`tests/e2e/preferences.spec.ts`
- 修改：`README.md`
- 修改：`docs/PRD.md`
- 修改：`docs/ARCHITECTURE.md`
- 修改：`docs/verification/README.md`

**接口：**

- 复用 `src/components/preferences/LocaleToggle.tsx`、`ThemeToggle.tsx`、`ProjectSidebar.tsx` 和 Cookie 解析函数。
- 无新增业务接口。

- [ ] **步骤 1：写端到端测试**

`tests/e2e/preferences.spec.ts`：

```ts
import { expect, test } from "playwright/test";

test.describe("工作台偏好设置", () => {
  test("语言、主题和侧栏状态刷新后保持", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByText("还没有项目。输入一个想法开始构建。")
    ).toBeVisible({ timeout: 30_000 });

    await page.getByRole("button", { name: "切换为英文" }).click();
    await expect(
      page.getByText("No projects yet. Describe an idea to start building.")
    ).toBeVisible();

    await page.getByRole("button", { name: "Switch to light theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await page
      .getByRole("button", { name: "Collapse project sidebar" })
      .click();
    await expect(page.locator(".workbench")).toHaveClass(
      "workbench-sidebar-collapsed"
    );

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.locator(".workbench")).toHaveClass(
      "workbench-sidebar-collapsed"
    );
    await expect(
      page.getByRole("button", { name: "Expand project sidebar" })
    ).toBeVisible();
    await expect(
      page.getByText("No projects yet. Describe an idea to start building.")
    ).toBeVisible();
  });
});
```

- [ ] **步骤 2：运行新端到端测试**

```powershell
pnpm test:e2e -- tests/e2e/preferences.spec.ts
```

预期：通过；若失败，先修复 Cookie、服务端首屏属性或布局类，不进入最终门禁。

- [ ] **步骤 3：运行完整质量门禁**

```powershell
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

预期：

- lint、typecheck、build 全部通过；
- Vitest 全量测试通过；
- Playwright 原有主流程测试与新增偏好测试全部通过。

- [ ] **步骤 4：人工视觉验收**

在 `1280x800` 保存并检查以下组合截图：

- 中文 + 深色 + 展开：`docs/verification/screenshots/preferences-zh-dark-expanded-1280x800.png`
- 英文 + 浅色 + 展开：`docs/verification/screenshots/preferences-en-light-expanded-1280x800.png`
- 英文 + 浅色 + 收缩：`docs/verification/screenshots/preferences-en-light-collapsed-1280x800.png`

验收点：

- 中英文界面无截断、无重叠；
- 两套主题下主要文本、次要文本、默认按钮、危险操作和禁用态对比清晰；
- 侧栏展开/收缩时三栏不横向溢出；
- 所有图标按钮悬停显示正确语言文案；
- `document.documentElement.lang`、`data-theme` 与服务端首屏一致；
- 刷新后语言、主题、侧栏状态保持；
- 生成应用 iframe 的沙箱属性和内部样式未受影响；
- 控制台错误 0、页面异常 0、失败请求 0。

- [ ] **步骤 5：更新文档与验证记录**

在 `README.md` 增加三项功能说明；在 `docs/PRD.md` 和 `docs/ARCHITECTURE.md` 记录界面偏好、Cookie 属性与不翻译内容范围；在 `docs/verification/README.md` 增加任务记录、测试结果和三张最终截图。

- [ ] **步骤 6：提交**

```powershell
git add README.md docs tests src
git commit -m "docs(verification): 完成工作台偏好设置验收"
```

不自动 push 或部署；等待用户明确确认后再发布。

---

## 最终交付清单

- [ ] 工作台全部界面文案在中英文之间切换，`<html lang>` 与 Cookie 同步。
- [ ] 默认中文、英文界面均无残留硬编码中文界面标签。
- [ ] 深色与浅色主题通过运行时 CSS 变量切换，刷新后无闪烁。
- [ ] 侧栏展开 `248px`、收缩 `64px`，项目选择和新建项目在收缩态可用。
- [ ] 三个偏好 Cookie 在 HTTPS 下包含 `Secure`，且不包含密钥。
- [ ] 生成应用沙箱、静态校验和 Agent 流程不受三项偏好影响。
- [ ] lint、typecheck、Vitest、生产构建和 Playwright 全部通过。
- [ ] 三张最终组合截图和验证记录已提交。
