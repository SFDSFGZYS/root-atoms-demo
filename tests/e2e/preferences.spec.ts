import { expect, test } from "playwright/test";

test.describe("工作台偏好设置", () => {
  test("语言、主题和侧栏状态刷新后保持", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByText("还没有项目。输入一个想法开始构建。")
    ).toBeVisible({ timeout: 30_000 });

    await page.getByRole("button", { name: "切换为英文" }).click();
    await expect(
      page.getByText("No projects yet. Describe an idea to start building.")
    ).toBeVisible();

    await page.getByRole("button", { name: "Switch to light theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await page
      .getByRole("button", { name: "Collapse project sidebar" })
      .click();
    await expect(page.locator(".workbench")).toHaveClass(
      "workbench workbench-sidebar-collapsed"
    );

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.locator(".workbench")).toHaveClass(
      "workbench workbench-sidebar-collapsed"
    );
    await expect(
      page.getByRole("button", { name: "Expand project sidebar" })
    ).toBeVisible();
    await expect(
      page.getByText("Start from an idea")
    ).toBeVisible();
  });
});
