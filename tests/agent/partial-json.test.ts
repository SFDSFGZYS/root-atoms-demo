import { describe, expect, it } from "vitest";
import { createJsonFieldStream } from "@/server/llm/json";

describe("createJsonFieldStream", () => {
  it("按 chunk 提取目标字符串字段并只返回新增内容", () => {
    const stream = createJsonFieldStream("brief");

    expect(stream.push('{"taskType":"create","brief":"构建')).toBe("构建");
    expect(stream.push("一个可以筛选")).toBe("一个可以筛选");
    expect(stream.push('的记账系统。"')).toBe("的记账系统。");
    expect(stream.push(',"versionTitle":"记账系统"}')).toBe("");
    expect(stream.value).toBe("构建一个可以筛选的记账系统。");
  });

  it("支持转义字符、中文字符和 Unicode 分片", () => {
    const stream = createJsonFieldStream("summary");

    expect(stream.push('{"summary":"第一行\\n')).toBe("第一行\n");
    expect(stream.push('第二行 \\"引用\\" ')).toBe('第二行 "引用" ');
    expect(stream.push("\\u4e")).toBe("");
    expect(stream.push("2d\\u6587")).toBe("中文");
  });

  it("忽略嵌套对象和其他字段中的同名文本", () => {
    const stream = createJsonFieldStream("approach");

    expect(
      stream.push(
        '{"meta":{"approach":"忽略"},"text":"\\"approach\\":\\"忽略\\"","approach":"真正内容"}'
      )
    ).toBe("真正内容");
  });

  it("字段尚未出现或不是字符串时返回空字符串", () => {
    const stream = createJsonFieldStream("message");

    expect(stream.push('{"message":123}')).toBe("");
    expect(stream.push(',"other":"x"}')).toBe("");
    expect(stream.value).toBe("");
  });
});
