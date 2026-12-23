import { expect, test } from "playwright/test";

const baseURL =
  process.env.PLAYWRIGHT_BASE_URL ??
  `http://127.0.0.1:${process.env.PLAYWRIGHT_PORT ?? "3000"}`;

test.describe("Mica 主流程", () => {
  test.setTimeout(600_000);

  test("创建项目、生成预览、继续修改、回退并刷新恢复", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("还没有项目。输入一个想法开始构建。")).toBeVisible({
      timeout: 30_000,
    });

    await page.getByRole("button", { name: "新建项目" }).click();
    await page
      .getByLabel("需求描述")
      .fill("做一个可以新增、筛选和统计的记账系统。");
    await page.getByRole("button", { name: "提交需求" }).click();

    await expect(page.getByText("正在输出")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("版本 1", { exact: true })).toBeVisible({
      timeout: 180_000,
    });
    await expect(page.getByText("你", { exact: true })).toHaveCount(1);
    await expect(page.getByText("本次运行")).toHaveCount(0);
    await expect(page.getByTitle("生成应用预览")).toBeVisible();

    const iframe = page.locator('iframe[title="生成应用预览"]');
    await expect(iframe).toHaveAttribute(
      "sandbox",
      "allow-scripts allow-forms"
    );

    const frame = page.frames().find((item) => item !== page.mainFrame());
    expect(frame).toBeDefined();
    await expect(frame!.locator("body")).not.toBeEmpty();

    const html = await frame!.content();
    expect(html).not.toMatch(
      /<(?:script|link|img)[^>]+(?:src|href)=["']https?:\/\//i
    );

    const cookieAccess = await frame!.evaluate(() => {
      try {
        return window.parent.document.cookie;
      } catch {
        return "blocked";
      }
    });
    expect(cookieAccess).toBe("blocked");

    await page
      .getByLabel("需求描述")
      .fill("增加按月份筛选，并把主题改成薄荷绿。");
    await page.getByRole("button", { name: "提交需求" }).click();

    await expect(page.getByText("版本 2", { exact: true })).toBeVisible({
      timeout: 180_000,
    });
    await expect(page.getByText("你", { exact: true })).toHaveCount(2);
    await expect(page.getByText("本次运行")).toHaveCount(0);

    const versionSelect = page.getByLabel("选择版本");
    await versionSelect.selectOption({ index: 2 });
    await expect(page.getByText(/当前版本：版本 1/)).toBeVisible();

    const version1Card = page
      .locator("article")
      .filter({ has: page.getByText("版本 1", { exact: true }) });
    await version1Card
      .getByRole("button", { name: "回退到此版本" })
      .click();

    await expect(page.getByText(/当前版本：版本 3/)).toBeVisible({
      timeout: 30_000,
    });

    await page.reload();
    await expect(page.getByText(/当前版本：版本 3/)).toBeVisible({
      timeout: 30_000,
    });
  });

  test("访客 B 看不到访客 A 的项目", async ({ browser }) => {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const pageA = await contextA.newPage();

    await pageA.goto("/");
    await expect(pageA.getByText("还没有项目。输入一个想法开始构建。")).toBeVisible({
      timeout: 30_000,
    });

    const createResponse = await contextA.request.post(
      `${baseURL}/api/projects`,
      {
        data: {
          prompt: "做一个访客隔离测试项目。",
          name: "访客 A 的项目",
        },
      }
    );
    expect(createResponse.status()).toBe(201);
    const created = await createResponse.json();
    const projectId = created.project.id as string;

    await pageA.reload();
    await expect(
      pageA.getByText("访客 A 的项目", { exact: true })
    ).toBeVisible();

    const pageB = await contextB.newPage();
    await pageB.goto("/");
    await expect(
      pageB.getByText("还没有项目。输入一个想法开始构建。")
    ).toBeVisible();
    await expect(
      pageB.getByText("访客 A 的项目", { exact: true })
    ).toHaveCount(0);

    const responseB = await contextB.request.get(
      `${baseURL}/api/projects/${projectId}`
    );
    expect(responseB.status()).toBe(404);

    const deleteResponse = await contextA.request.delete(
      `${baseURL}/api/projects/${projectId}`
    );
    expect(deleteResponse.status()).toBe(204);
  });
});



