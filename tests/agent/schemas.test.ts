import { describe, expect, it } from "vitest";
import {
  ArchitectOutputSchema,
  EngineerOutputSchema,
  LeadOutputSchema,
  ReviewerOutputSchema,
} from "@/server/agent/schemas";
import {
  rejectedReview,
  validEngineer,
  validLead,
  validPlan,
} from "./fixtures";

describe("Agent schema", () => {
  it("LeadOutputSchema 拒绝少于两条验收标准", () => {
    expect(() =>
      LeadOutputSchema.parse({
        ...validLead,
        acceptanceCriteria: ["只有一条验收标准"],
      })
    ).toThrow();
  });

  it("LeadOutputSchema 为缺失的 versionTitle 补默认值", () => {
    const withoutTitle = { ...validLead };
    delete (withoutTitle as { versionTitle?: string }).versionTitle;

    expect(LeadOutputSchema.parse(withoutTitle).versionTitle).toBe("新版本");
  });
  it("ArchitectOutputSchema 要求三个不同文件", () => {
    const duplicate = {
      ...validPlan,
      filePlan: [validPlan.filePlan[0], validPlan.filePlan[0], validPlan.filePlan[0]],
    };

    expect(() => ArchitectOutputSchema.parse(duplicate)).toThrow();
  });

  it("EngineerOutputSchema 要求三个不同文件", () => {
    const duplicate = {
      ...validEngineer,
      files: [validEngineer.files[0], validEngineer.files[0], validEngineer.files[0]],
    };

    expect(() => EngineerOutputSchema.parse(duplicate)).toThrow();
  });

  it("ReviewerOutputSchema 拒绝非法严重级别", () => {
    expect(() =>
      ReviewerOutputSchema.parse({
        ...rejectedReview,
        issues: [
          {
            severity: "critical",
            file: "app.js",
            message: "非法严重级别",
          },
        ],
      })
    ).toThrow();
  });
});


