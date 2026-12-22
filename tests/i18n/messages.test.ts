import { describe, expect, it } from "vitest";
import { getMessages, isLocale } from "@/lib/i18n";
import {
  DEFAULT_LOCALE,
  parseLocaleCookie,
} from "@/lib/preferences";

describe("国际化字典", () => {
  it("默认语言为中文并识别中英文", () => {
    expect(DEFAULT_LOCALE).toBe("zh-CN");
    expect(isLocale("zh-CN")).toBe(true);
    expect(isLocale("en-US")).toBe(true);
    expect(isLocale("fr-FR")).toBe(false);
    expect(parseLocaleCookie("en-US")).toBe("en-US");
    expect(parseLocaleCookie("invalid")).toBe("zh-CN");
  });

  it("中英文字典包含相同结构和关键文案", () => {
    const zh = getMessages("zh-CN");
    const en = getMessages("en-US");

    expect(zh.sidebar.newProject).toBe("新建项目");
    expect(en.sidebar.newProject).toBe("New project");
    expect(zh.chat.examples.accounting).toContain("记账系统");
    expect(en.chat.examples.accounting).toContain("expense tracker");
    expect(zh.errors.codes.RATE_LIMITED).toBe("今日生成次数已用完");
    expect(en.errors.codes.RATE_LIMITED).toContain("limit");
    expect(Object.keys(zh.errors.codes)).toEqual(Object.keys(en.errors.codes));
  });
});
