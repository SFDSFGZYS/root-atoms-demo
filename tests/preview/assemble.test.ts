import { describe, expect, it } from "vitest";
import { assemblePreviewDocument } from "@/server/preview/assemble";
import { PREVIEW_SANDBOX } from "@/server/preview/sandbox";

const files = {
  "index.html":
    '<!doctype html><html lang="zh-CN"><head><link rel="stylesheet" href="https://example.com/a.css"><script src="https://example.com/app.js"></script></head><body><div id="app">Hello</div></body></html>',
  "styles.css": "body { color: red; }",
  "app.js": "console.log('ok');",
};

describe("assemblePreviewDocument", () => {
  it("内联 CSS 和 JS", () => {
    const html = assemblePreviewDocument(files);

    expect(html).toContain("<style>body { color: red; }</style>");
    expect(html).toContain("<script>console.log('ok');</script>");
  });

  it("注入 CSP", () => {
    const html = assemblePreviewDocument(files);

    expect(html).toContain('http-equiv="Content-Security-Policy"');
    expect(html).toContain("default-src 'none'");
    expect(html).toContain("connect-src 'none'");
  });

  it("移除外部 link 和 script src", () => {
    const html = assemblePreviewDocument(files);

    expect(html).not.toContain("example.com/a.css");
    expect(html).not.toContain("example.com/app.js");
  });

  it("保留页面文本", () => {
    const html = assemblePreviewDocument(files);

    expect(html).toContain("Hello");
  });

  it("app.js 包含 </script 时抛出 PREVIEW_ASSEMBLY_FAILED", () => {
    expect(() =>
      assemblePreviewDocument({
        ...files,
        "app.js": "const html = '</script>';",
      })
    ).toThrow("app.js 包含不安全的关闭标签");
  });
});

describe("PREVIEW_SANDBOX", () => {
  it("只允许脚本和表单，不包含 allow-same-origin", () => {
    expect(PREVIEW_SANDBOX).toBe("allow-scripts allow-forms");
    expect(PREVIEW_SANDBOX).not.toContain("allow-same-origin");
    expect(PREVIEW_SANDBOX).not.toContain("allow-top-navigation");
    expect(PREVIEW_SANDBOX).not.toContain("allow-popups");
  });
});
