import { parse as parseJs } from "acorn";
import { parse as parseHtml } from "parse5";
import { GeneratedFilesSchema } from "@/lib/contracts/version";
import type { GeneratedFiles } from "@/lib/contracts/version";

export interface ValidationIssue {
  code: string;
  file: "index.html" | "styles.css" | "app.js";
  message: string;
}

interface HtmlNode {
  nodeName?: string;
  tagName?: string;
  value?: string;
  attrs?: Array<{ name: string; value: string }>;
  childNodes?: HtmlNode[];
  parentNode?: HtmlNode;
}

const MAX_FILE_BYTES = 60 * 1024;
const MAX_TOTAL_BYTES = 120 * 1024;
const REQUIRED_FILES = ["index.html", "styles.css", "app.js"] as const;

function addIssue(
  issues: ValidationIssue[],
  code: string,
  file: ValidationIssue["file"],
  message: string
): void {
  issues.push({ code, file, message });
}

function isExternalUrl(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  return (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("//")
  );
}

function getAttr(node: HtmlNode, name: string): string | null {
  return node.attrs?.find((attr) => attr.name === name)?.value ?? null;
}

function walk(node: HtmlNode, visit: (node: HtmlNode) => void): void {
  visit(node);

  for (const child of node.childNodes ?? []) {
    walk(child, visit);
  }
}

function getTextContent(node: HtmlNode): string {
  if (node.nodeName === "#text") {
    return node.value ?? "";
  }

  return (node.childNodes ?? []).map(getTextContent).join("");
}

function findForbiddenJs(code: string): string[] {
  const patterns: Array<{ pattern: RegExp; label: string }> = [
    { pattern: /\bfetch\s*\(/, label: "fetch(" },
    { pattern: /\bXMLHttpRequest\b/, label: "XMLHttpRequest" },
    { pattern: /\bWebSocket\b/, label: "WebSocket" },
    { pattern: /\bEventSource\b/, label: "EventSource" },
    { pattern: /\bnavigator\.sendBeacon\b/, label: "navigator.sendBeacon" },
    { pattern: /\bimport\s*\(/, label: "import(" },
    { pattern: /\brequire\s*\(/, label: "require(" },
  ];

  const found: string[] = [];

  for (const { pattern, label } of patterns) {
    if (pattern.test(code)) {
      found.push(label);
    }
  }

  return found;
}

function findForbiddenCss(css: string): string[] {
  const found: string[] = [];

  if (/@import/i.test(css)) {
    found.push("@import");
  }

  if (/url\(\s*['"]?\s*(?:https?:)?\/\//i.test(css)) {
    found.push("url(http...)");
  }

  return found;
}

function checkHtml(html: string, issues: ValidationIssue[]): void {
  let root: HtmlNode;

  try {
    root = parseHtml(html) as unknown as HtmlNode;
  } catch {
    addIssue(issues, "INVALID_STRUCTURE", "index.html", "HTML 解析失败");
    return;
  }

  const inlineScripts: string[] = [];
  const inlineStyles: string[] = [];

  walk(root, (node) => {
    if (node.tagName === "script") {
      const src = getAttr(node, "src");

      if (src) {
        addIssue(
          issues,
          "EXTERNAL_RESOURCE",
          "index.html",
          "index.html 不得包含 <script src>（包括 app.js）；宿主会自动内联脚本"
        );
      } else {
        inlineScripts.push(getTextContent(node));
      }
    }

    if (node.tagName === "link") {
      const href = getAttr(node, "href");

      if (href && isExternalUrl(href)) {
        addIssue(
          issues,
          "EXTERNAL_RESOURCE",
          "index.html",
          "index.html 不得包含 <link href>（包括 styles.css）；宿主会自动内联样式"
        );
      }
    }

    if (node.tagName === "img") {
      const src = getAttr(node, "src");

      if (src && isExternalUrl(src)) {
        addIssue(
          issues,
          "EXTERNAL_RESOURCE",
          "index.html",
          "index.html 不得引用外部图片"
        );
      }
    }

    if (node.tagName !== "script" && node.tagName !== "img") {
      const src = getAttr(node, "src");

      if (src && isExternalUrl(src)) {
        addIssue(
          issues,
          "EXTERNAL_RESOURCE",
          "index.html",
          `${node.tagName ?? "元素"} 不得引用外部资源`
        );
      }
    }

    if (node.tagName === "style") {
      inlineStyles.push(getTextContent(node));
    }
  });

  for (const script of inlineScripts) {
    for (const forbidden of findForbiddenJs(script)) {
      addIssue(
        issues,
        "EXTERNAL_RESOURCE",
        "index.html",
        `index.html 内联脚本不得使用 ${forbidden}`
      );
    }
  }

  for (const style of inlineStyles) {
    for (const forbidden of findForbiddenCss(style)) {
      addIssue(
        issues,
        "EXTERNAL_RESOURCE",
        "index.html",
        `index.html 内联样式不得使用 ${forbidden}`
      );
    }
  }
}

export function validateGeneratedFiles(files: GeneratedFiles): {
  ok: boolean;
  issues: ValidationIssue[];
} {
  const issues: ValidationIssue[] = [];
  const parsed = GeneratedFilesSchema.safeParse(files);

  if (!parsed.success) {
    return {
      ok: false,
      issues: [
        {
          code: "INVALID_STRUCTURE",
          file: "index.html",
          message: "生成文件结构不合法",
        },
      ],
    };
  }

  const valid = parsed.data;
  const encoder = new TextEncoder();
  let totalBytes = 0;

  for (const path of REQUIRED_FILES) {
    const bytes = encoder.encode(valid[path]).byteLength;
    totalBytes += bytes;

    if (bytes > MAX_FILE_BYTES) {
      addIssue(
        issues,
        "FILE_TOO_LARGE",
        path,
        `${path} 超过 60KB 限制`
      );
    }
  }

  if (totalBytes > MAX_TOTAL_BYTES) {
    addIssue(
      issues,
      "TOTAL_TOO_LARGE",
      "index.html",
      "生成文件总大小超过 120KB 限制"
    );
  }

  if (valid["index.html"].trim().length === 0) {
    addIssue(
      issues,
      "EMPTY_INDEX",
      "index.html",
      "index.html 不能为空"
    );
  }

  try {
    parseJs(valid["app.js"], {
      ecmaVersion: "latest",
      sourceType: "script",
    });
  } catch (error) {
    addIssue(
      issues,
      "JS_SYNTAX",
      "app.js",
      `JavaScript 语法错误：${error instanceof Error ? error.message : "未知错误"}`
    );
  }

  checkHtml(valid["index.html"], issues);

  for (const forbiddenCss of findForbiddenCss(valid["styles.css"])) {
    addIssue(
      issues,
      "EXTERNAL_RESOURCE",
      "styles.css",
      `styles.css 不得使用 ${forbiddenCss}`
    );
  }

  for (const forbiddenJs of findForbiddenJs(valid["app.js"])) {
    addIssue(
      issues,
      "EXTERNAL_RESOURCE",
      "app.js",
      `app.js 不得使用 ${forbiddenJs}`
    );
  }

  if (/<\/script/i.test(valid["app.js"])) {
    addIssue(
      issues,
      "UNSAFE_CLOSING_TAG",
      "app.js",
      "app.js 不得包含 </script 关闭标签"
    );
  }

  if (/<\/style/i.test(valid["styles.css"])) {
    addIssue(
      issues,
      "UNSAFE_CLOSING_TAG",
      "styles.css",
      "styles.css 不得包含 </style 关闭标签"
    );
  }

  return { ok: issues.length === 0, issues };
}


