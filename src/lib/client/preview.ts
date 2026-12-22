import { PREVIEW_SANDBOX } from "@/lib/contracts/preview";
import type { GeneratedFiles } from "@/lib/contracts/version";

const CSP_META = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none';">`;

const ERROR_REPORTER = `<script>window.addEventListener("error",function(event){parent.postMessage({source:"mica-preview",type:"runtime-error",message:String(event.message||"未知错误")},"*");});window.addEventListener("unhandledrejection",function(event){parent.postMessage({source:"mica-preview",type:"runtime-error",message:String(event.reason||"未知错误")},"*");});</script>`;

export { PREVIEW_SANDBOX };

export function assembleClientPreview(files: GeneratedFiles): string {
  if (/<\/script/i.test(files["app.js"])) {
    throw new Error("app.js 包含不安全的关闭标签");
  }

  if (/<\/style/i.test(files["styles.css"])) {
    throw new Error("styles.css 包含不安全的关闭标签");
  }

  let html = files["index.html"];

  html = html.replace(/<link\b[^>]*>/gi, "");
  html = html.replace(
    /<script\b[^>]*\bsrc\s*=\s*["'][^"']*["'][^>]*>[\s\S]*?<\/script>/gi,
    ""
  );

  if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/<head([^>]*)>/i, `<head$1>${CSP_META}`);
  } else {
    html = CSP_META + html;
  }

  const style = `<style>${files["styles.css"]}</style>`;
  if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, `${style}</head>`);
  } else {
    html = style + html;
  }

  const script = `<script>${files["app.js"]}</script>`;
  if (/<\/body>/i.test(html)) {
    html = html.replace(
      /<\/body>/i,
      `${ERROR_REPORTER}${script}</body>`
    );
  } else {
    html += ERROR_REPORTER + script;
  }

  return html;
}
