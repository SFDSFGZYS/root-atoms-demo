import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { PreferencesProvider, usePreferences } from "@/components/providers/PreferencesProvider";
import { LocaleToggle } from "@/components/preferences/LocaleToggle";

function Sample() {
  const { messages } = usePreferences();
  return <p>{messages.sidebar.newProject}</p>;
}

describe("语言切换", () => {
  beforeEach(() => {
    document.cookie = "mica_locale=; Max-Age=0; Path=/";
    document.documentElement.lang = "zh-CN";
  });

  it("切换英文后更新界面、html lang 和 Cookie", async () => {
    render(
      <PreferencesProvider
        initialLocale="zh-CN"
        initialTheme="dark"
        initialSidebarCollapsed={false}
      >
        <LocaleToggle />
        <Sample />
      </PreferencesProvider>
    );

    expect(screen.getByText("新建项目")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "切换为英文" }));

    expect(await screen.findByText("New project")).toBeVisible();
    expect(document.documentElement.lang).toBe("en-US");
    expect(document.cookie).toContain("mica_locale=en-US");
    expect(
      screen.getByRole("button", { name: "Switch to Chinese" })
    ).toBeVisible();
  });
});
