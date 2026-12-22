import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { PreferencesProvider } from "@/components/providers/PreferencesProvider";
import { ThemeToggle } from "@/components/preferences/ThemeToggle";

describe("主题切换", () => {
  beforeEach(() => {
    document.cookie = "mica_theme=; Max-Age=0; Path=/";
    document.documentElement.dataset.theme = "dark";
  });

  it("深色切换为浅色并写入 Cookie", async () => {
    render(
      <PreferencesProvider
        initialLocale="zh-CN"
        initialTheme="dark"
        initialSidebarCollapsed={false}
      >
        <ThemeToggle />
      </PreferencesProvider>
    );

    fireEvent.click(
      screen.getByRole("button", { name: "切换为浅色主题" })
    );

    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.cookie).toContain("mica_theme=light");
    expect(
      screen.getByRole("button", { name: "切换为深色主题" })
    ).toBeVisible();
  });
});
