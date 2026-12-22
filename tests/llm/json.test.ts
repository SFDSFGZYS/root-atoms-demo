import { describe, expect, it } from "vitest";
import { parseJsonText } from "@/server/llm/json";

describe("parseJsonText", () => {
  it("解析带代码围栏的 JSON", () => {
    expect(parseJsonText('```json\n{"ok":true}\n```')).toEqual({ ok: true });
  });

  it("解析普通 JSON", () => {
    expect(parseJsonText('  {"ok":true}  ')).toEqual({ ok: true });
  });

  it("解析大写 JSON 围栏", () => {
    expect(parseJsonText('```JSON\n{"ok":true}\n```')).toEqual({ ok: true });
  });

  it("解析前后带说明文字的 JSON", () => {
    expect(
      parseJsonText('这是结果：\n```json\n{"ok":true}\n```\n以上。')
    ).toEqual({ ok: true });
  });
  it("拒绝非 JSON 文本", () => {
    expect(() => parseJsonText("这不是 JSON")).toThrow(
      "模型没有返回合法 JSON"
    );
  });
});

