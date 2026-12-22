import { z } from "zod";

// 模型输出可能附带额外说明字段；这里丢弃未知字段，只校验并保留业务需要的数据。
// 对外 HTTP 契约仍保持 strict。

export const LeadOutputSchema = z
  .object({
    taskType: z.enum(["create", "modify"]),
    brief: z.string().min(20).max(2000),
    acceptanceCriteria: z
      .array(z.string().min(5).max(300))
      .min(2)
      .max(8),
    versionTitle: z.string().min(2).max(80).default("新版本"),
  })
;

export type LeadOutput = z.infer<typeof LeadOutputSchema>;

export const FilePlanItemSchema = z
  .object({
    path: z.enum(["index.html", "styles.css", "app.js"]),
    action: z.enum(["create", "update", "keep"]),
    purpose: z.string().min(5).max(300),
  })
;

export const ArchitectOutputSchema = z
  .object({
    approach: z.string().min(20).max(2000),
    filePlan: z.array(FilePlanItemSchema).length(3),
    stateModel: z.string().min(10).max(1500),
    risks: z.array(z.string().max(300)).max(6),
  })
  .refine((output) => new Set(output.filePlan.map((item) => item.path)).size === 3, {
    message: "filePlan 必须包含 index.html、styles.css 和 app.js",
  });

export type ArchitectOutput = z.infer<typeof ArchitectOutputSchema>;

export const GeneratedFileSchema = z
  .object({
    path: z.enum(["index.html", "styles.css", "app.js"]),
    content: z.string().max(60_000),
  })
;

export const EngineerOutputSchema = z
  .object({
    files: z.array(GeneratedFileSchema).length(3),
    changeSummary: z.string().min(10).max(1000),
    versionTitle: z.string().min(2).max(80).default("新版本"),
  })
  .refine((output) => new Set(output.files.map((file) => file.path)).size === 3, {
    message: "files 必须包含 index.html、styles.css 和 app.js",
  });

export type EngineerOutput = z.infer<typeof EngineerOutputSchema>;

export const ReviewIssueSchema = z
  .object({
    severity: z.enum(["blocker", "warning"]),
    file: z.enum(["index.html", "styles.css", "app.js"]),
    message: z.string().min(5).max(500),
  })
;

export type ReviewIssue = z.infer<typeof ReviewIssueSchema>;

export const ReviewerOutputSchema = z
  .object({
    approved: z.boolean(),
    summary: z.string().min(10).max(1000),
    issues: z.array(ReviewIssueSchema).max(10),
  })
;

export type ReviewerOutput = z.infer<typeof ReviewerOutputSchema>;



