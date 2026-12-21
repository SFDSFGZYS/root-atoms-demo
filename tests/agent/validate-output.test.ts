import { describe, expect, it } from "vitest";
import { validateGeneratedFiles } from "@/server/agent/validate-output";

const validFiles = {
  "index.html":
    '<!doctype html><html lang="zh-CN"><head></head><body><div id="app"></div></body></html>',
  "styles.css": "body { margin: 0; }",
  "app.js": "console.log('ok');",
};

describe("validateGeneratedFiles", () => {
  it("接受合法文件", () => {
    const result = validateGeneratedFiles(validFiles);

    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("拒绝外部脚本", () => {
    const result = validateGeneratedFiles({
      ...validFiles,
      "index.html":
        '<script src="https://example.com/app.js"></script><div id="app"></div>',
    });

    expect(result.ok).toBe(false);
    expect(result.issues[0].code).toBe("EXTERNAL_RESOURCE");
  });

  it("拒绝 JavaScript 语法错误", () => {
    const result = validateGeneratedFiles({
      ...validFiles,
      "app.js": "const = ;",
    });

    expect(result.ok).toBe(false);
    expect(result.issues[0].code).toBe("JS_SYNTAX");
  });

  it("拒绝外部样式和图片", () => {
    const result = validateGeneratedFiles({
      ...validFiles,
      "index.html":
        '<link rel="stylesheet" href="https://example.com/a.css"><img src="https://example.com/a.png">',
    });

    expect(result.ok).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toEqual([
      "EXTERNAL_RESOURCE",
      "EXTERNAL_RESOURCE",
    ]);
  });

  it("拒绝 CSS @import 和外部 url", () => {
    const result = validateGeneratedFiles({
      ...validFiles,
      "styles.css":
        "@import url('https://example.com/a.css'); body { background: url(//example.com/a.png); }",
    });

    expect(result.ok).toBe(false);
    expect(result.issues[0].code).toBe("EXTERNAL_RESOURCE");
  });

  it("拒绝 fetch、WebSocket 和动态 import", () => {
    const result = validateGeneratedFiles({
      ...validFiles,
      "app.js": "fetch('/api'); const ws = new WebSocket('wss://example.com'); import('./x.js');",
    });

    expect(result.ok).toBe(false);
    expect(result.issues.every((issue) => issue.code === "EXTERNAL_RESOURCE")).toBe(true);
    expect(result.issues.length).toBeGreaterThanOrEqual(3);
  });

  it("拒绝 app.js 中的 </script>", () => {
    const result = validateGeneratedFiles({
      ...validFiles,
      "app.js": "const html = '</script>';",
    });

    expect(result.ok).toBe(false);
    expect(result.issues[0].code).toBe("UNSAFE_CLOSING_TAG");
  });

  it("拒绝 styles.css 中的 </style>", () => {
    const result = validateGeneratedFiles({
      ...validFiles,
      "styles.css": "body::after { content: '</style>'; }",
    });

    expect(result.ok).toBe(false);
    expect(result.issues[0].code).toBe("UNSAFE_CLOSING_TAG");
  });

  it("拒绝超过 60KB 的单文件", () => {
    const result = validateGeneratedFiles({
      ...validFiles,
      "app.js": `/*${"a".repeat(60 * 1024 + 1)}*/`,
    });

    expect(result.ok).toBe(false);
    expect(result.issues[0].code).toBe("FILE_TOO_LARGE");
  });

  it("拒绝超过 120KB 的总大小", () => {
    const result = validateGeneratedFiles({
      "index.html": `<div>${"a".repeat(5 * 1024)}</div>`,
      "styles.css": `/*${"a".repeat(59 * 1024)}*/`,
      "app.js": `/*${"b".repeat(59 * 1024)}*/`,
    });

    expect(result.ok).toBe(false);
    expect(result.issues[0].code).toBe("TOTAL_TOO_LARGE");
  });

  it("允许文本中的普通 https 链接", () => {
    const result = validateGeneratedFiles({
      ...validFiles,
      "index.html": "<p>参考 https://example.com 文档</p>",
      "app.js": "const url = 'https://example.com';",
    });

    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("允许 data 图片", () => {
    const result = validateGeneratedFiles({
      ...validFiles,
      "index.html": '<img src="data:image/png;base64,iVBORw0KGgo=">',
    });

    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
  });
});
