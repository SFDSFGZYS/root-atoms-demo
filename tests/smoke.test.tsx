import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";

describe("工程基线", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("渲染桌面工作台", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("测试环境不请求网络"))
    );

    render(<Home />);

    expect(screen.getByRole("button", { name: "新建项目" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "需求描述" })).toBeVisible();
    expect(screen.getByText("从一个想法开始")).toBeVisible();
  });
});
