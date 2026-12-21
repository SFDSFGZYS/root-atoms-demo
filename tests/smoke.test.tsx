import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Home from "@/app/page";

describe("工程基线", () => {
  it("渲染中文占位页面", () => {
    render(<Home />);

    expect(screen.getByRole("heading", { name: "Mica 正在准备中" })).toBeVisible();
  });
});
