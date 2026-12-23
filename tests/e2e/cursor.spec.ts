import { expect, test } from "playwright/test";

test.describe("工作台鼠标指针", () => {
  test("可点击控件使用手型指针，禁用控件使用不可用指针", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByText("还没有项目。输入一个想法开始构建。")
    ).toBeVisible({ timeout: 30_000 });

    const pointerTargets = [
      page.getByRole("button", { name: "新建项目" }),
      page.getByRole("button", { name: "收起项目栏" }),
      page.getByRole("tab", { name: "预览" }),
      page.getByRole("tab", { name: "源码" }),
      page.getByRole("button", { name: "桌面宽度" }),
      page.getByRole("button", { name: "平板宽度" }),
      page.getByRole("button", { name: "手机宽度" }),
      page.getByRole("button", { name: "刷新预览" }),
      page.getByRole("button", { name: "切换为英文" }),
      page.getByRole("button", { name: "切换为浅色主题" }),
      page.getByRole("button", {
        name: "做一个可以记录收支、分类筛选并查看月度汇总的记账系统。",
      }),
      page.getByRole("button", {
        name: "做一个可以移动、碰撞和计分的休闲小游戏。",
      }),
    ];

    for (const target of pointerTargets) {
      await expect(target).toBeVisible();
      await expect
        .poll(() => target.evaluate((element) => getComputedStyle(element).cursor))
        .toBe("pointer");
    }

    const disabledTargets = [
      page.getByRole("button", { name: "提交需求" }),
      page.getByRole("button", { name: "复制错误" }),
      page.getByLabel("选择版本"),
    ];

    for (const target of disabledTargets) {
      await expect(target).toBeDisabled();
      await expect
        .poll(() => target.evaluate((element) => getComputedStyle(element).cursor))
        .toBe("not-allowed");
    }
  });
});
