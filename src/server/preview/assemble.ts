import { parse, serialize } from "parse5";
import { AppError } from "@/lib/contracts/errors";
import { GeneratedFilesSchema } from "@/lib/contracts/version";
import type { GeneratedFiles } from "@/lib/contracts/version";

interface HtmlNode {
  nodeName?: string;
  tagName?: string;
  attrs?: Array<{ name: string; value: string }>;
  childNodes?: HtmlNode[];
  parentNode?: HtmlNode;
}

const CSP_META = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none';">`;

function getAttr(node: HtmlNode, name: string): string | null {
  return node.attrs?.find((attr) => attr.name === name)?.value ?? null;
}

function walk(node: HtmlNode, visit: (node: HtmlNode) => void): void {
  visit(node);

  for (const child of node.childNodes ?? []) {
    walk(child, visit);
  }
}

function removeNode(node: HtmlNode): void {
  const parent = node.parentNode;

  if (!parent?.childNodes) {
    return;
  }

  parent.childNodes = parent.childNodes.filter((child) => child !== node);
}

function insertBefore(html: string, tag: string, content: string): string {
  const index = html.toLowerCase().lastIndexOf(tag);

  if (index === -1) {
    return html + content;
  }

  return html.slice(0, index) + content + html.slice(index);
}

export function assemblePreviewDocument(files: GeneratedFiles): string {
  const parsed = GeneratedFilesSchema.safeParse(files);

  if (!parsed.success) {
    throw new AppError("PREVIEW_ASSEMBLY_FAILED", "生成文件结构不合法", 500);
  }

  const valid = parsed.data;

  if (/<\/script/i.test(valid["app.js"])) {
    throw new AppError(
      "PREVIEW_ASSEMBLY_FAILED",
      "app.js 包含不安全的关闭标签",
      500
    );
  }

  if (/<\/style/i.test(valid["styles.css"])) {
    throw new AppError(
      "PREVIEW_ASSEMBLY_FAILED",
      "styles.css 包含不安全的关闭标签",
      500
    );
  }

  const document = parse(valid["index.html"]);
  const root = document as unknown as HtmlNode;
  const nodesToRemove: HtmlNode[] = [];

  walk(root, (node) => {
    if (node.tagName === "link") {
      nodesToRemove.push(node);
    }

    if (node.tagName === "script" && getAttr(node, "src")) {
      nodesToRemove.push(node);
    }
  });

  for (const node of nodesToRemove) {
    removeNode(node);
  }

  let html = serialize(document);
  html = html.replace(/(<head[^>]*>)/i, `$1${CSP_META}`);
  html = insertBefore(html, "</head>", `<style>${valid["styles.css"]}</style>`);
  html = insertBefore(html, "</body>", `<script>${valid["app.js"]}</script>`);

  return html;
}
