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
