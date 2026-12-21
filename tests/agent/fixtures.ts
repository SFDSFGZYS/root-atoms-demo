import type { GeneratedFiles, VersionSummary } from "@/lib/contracts/version";
import type { AgentContext } from "@/server/agent/context";
import type {
  ArchitectOutput,
  EngineerOutput,
  LeadOutput,
  ReviewerOutput,
} from "@/server/agent/schemas";

const uuid = "11111111-1111-4111-8111-111111111111";
const iso = "2026-12-21T00:00:00.000Z";

export const validFiles: GeneratedFiles = {
  "index.html":
    '<!doctype html><html lang="zh-CN"><body><div id="app"></div></body></html>',
  "styles.css": "body { margin: 0; font-family: sans-serif; }",
  "app.js": "console.log('mica');",
};

export const baseVersion: VersionSummary = {
  id: uuid,
  number: 1,
  title: "初始版本",
  summary: "初始版本摘要。",
  createdAt: iso,
};

export const validLead: LeadOutput = {
  taskType: "create",
  brief: "构建一个可以新增记录、按分类筛选并查看月度汇总的记账系统。",
  acceptanceCriteria: [
    "可以新增记录",
    "可以按分类筛选",
    "可以查看月度汇总",
  ],
  versionTitle: "记账系统",
};

export const validPlan: ArchitectOutput = {
  approach: "采用单页多视图结构，使用本地状态管理记录、筛选和汇总。",
  filePlan: [
    {
      path: "index.html",
      action: "create",
      purpose: "应用外壳和语义结构",
    },
    {
      path: "styles.css",
      action: "create",
      purpose: "石墨色布局和组件样式",
    },
    {
      path: "app.js",
      action: "create",
      purpose: "记录状态、筛选逻辑和月度汇总",
    },
  ],
  stateModel: "使用数组保存记录，并派生筛选结果和月度汇总。",
  risks: ["生成代码过长可能导致输出截断"],
};

export const validEngineer: EngineerOutput = {
  files: [
    {
      path: "index.html",
      content: validFiles["index.html"],
    },
    {
      path: "styles.css",
      content: validFiles["styles.css"],
    },
    {
      path: "app.js",
      content: validFiles["app.js"],
    },
  ],
  changeSummary: "创建记账系统的页面结构、样式和交互逻辑。",
  versionTitle: "记账系统",
};

export const rejectedReview: ReviewerOutput = {
  approved: false,
  summary: "实现缺少按分类筛选功能，无法满足验收标准。",
  issues: [
    {
      severity: "blocker",
      file: "app.js",
      message: "没有实现按分类筛选记录。",
    },
  ],
};

export function makeContext(
  overrides: Partial<AgentContext> = {}
): AgentContext {
  return {
    projectName: "记账系统",
    userMessage: "做一个可以新增、筛选和统计的记账系统。",
    baseVersion: null,
    baseFiles: null,
    ...overrides,
  };
}
