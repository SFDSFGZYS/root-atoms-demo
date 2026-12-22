import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SourcePane } from "@/components/source/SourcePane";
import type { GeneratedFiles } from "@/lib/contracts/version";

const files: GeneratedFiles = {
  "index.html": "<!doctype html><html><body></body></html>",
  "styles.css": "body { margin: 0; }",
  "app.js": Array.from(
    { length: 120 },
    (_, index) => `const line_${index + 1} = "一段足够长的代码内容用于验证滚动容器";`
  ).join("\n"),
};

describe("SourcePane", () => {
  it("只保留一个滚动容器，代码区不再创建嵌套滚动条", () => {
    const { container } = render(
      <SourcePane files={files} selectedFile="app.js" onSelectFile={() => undefined} />
    );

    const scrollers = container.querySelectorAll(
      '[class*="overflow-auto"], [class*="overflow-x-auto"], [class*="overflow-y-auto"]'
    );
    expect(scrollers).toHaveLength(1);

    const lineNumbers = container.querySelector("ol");
    expect(lineNumbers).toHaveClass("sticky", "left-0");
    expect(lineNumbers?.querySelectorAll("li")).toHaveLength(120);
  });
});
