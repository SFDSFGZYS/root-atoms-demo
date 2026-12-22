import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PreferencesProvider } from "@/components/providers/PreferencesProvider";
import { PreviewPane } from "@/components/preview/PreviewPane";

const files = {
  "index.html":
    "<!doctype html><html><head><title>预览</title></head><body><div id=\"app\"></div></body></html>",
  "styles.css": "",
  "app.js": "console.log('ok')",
};

describe("预览运行时错误", () => {
  it("错误条使用主题无关的深红前景色", async () => {
    render(
      <PreferencesProvider
        initialLocale="zh-CN"
        initialTheme="dark"
        initialSidebarCollapsed={false}
      >
        <PreviewPane
          files={files}
          device="desktop"
          refreshKey={0}
          running={false}
          stage={null}
          onErrorChange={() => undefined}
        />
      </PreferencesProvider>
    );

    const iframe = screen.getByTitle(
      "生成应用预览"
    ) as HTMLIFrameElement;
    fireEvent(
      window,
      new MessageEvent("message", {
        data: {
          source: "mica-preview",
          type: "runtime-error",
          message: "boom",
        },
        source: iframe.contentWindow ?? null,
      })
    );

    const text = await screen.findByText("预览运行错误：boom");
    const banner = text.parentElement;
    expect(banner).not.toHaveClass("text-danger");
    expect(banner).toHaveClass("text-[#b42318]");
  });
});
