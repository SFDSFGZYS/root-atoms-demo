import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PreferencesProvider } from "@/components/providers/PreferencesProvider";
import { PreviewPane } from "@/components/preview/PreviewPane";

const files = {
  "index.html":
    "<!doctype html><html><head><title>预览</title></head><body><div id=\"app\"></div></body></html>",
  "styles.css": "",
  "app.js": "console.log('ok')",
};

function PreviewHarness({
  previewFiles,
  refreshKey,
  onErrorChange,
}: {
  previewFiles: typeof files;
  refreshKey: number;
  onErrorChange: (error: string | null) => void;
}) {
  return (
    <PreferencesProvider
      initialLocale="zh-CN"
      initialTheme="dark"
      initialSidebarCollapsed={false}
    >
      <PreviewPane
        files={previewFiles}
        device="desktop"
        refreshKey={refreshKey}
        running={false}
        stage={null}
        onErrorChange={onErrorChange}
      />
    </PreferencesProvider>
  );
}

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

  it("切换版本得到新文件后清除旧运行时错误", async () => {
    const onErrorChange = vi.fn();
    const { rerender } = render(
      <PreviewHarness
        previewFiles={files}
        refreshKey={0}
        onErrorChange={onErrorChange}
      />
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
          message: "旧的 classList 错误",
        },
        source: iframe.contentWindow ?? null,
      })
    );
    await screen.findByText("预览运行错误：旧的 classList 错误");
    expect(onErrorChange).toHaveBeenLastCalledWith("旧的 classList 错误");

    rerender(
      <PreviewHarness
        previewFiles={{ ...files, "app.js": "console.log('fixed')" }}
        refreshKey={0}
        onErrorChange={onErrorChange}
      />
    );

    await waitFor(() => {
      expect(
        screen.queryByText("预览运行错误：旧的 classList 错误")
      ).not.toBeInTheDocument();
      expect(onErrorChange).toHaveBeenLastCalledWith(null);
    });
  });

  it("手动刷新预览后清除旧运行时错误", async () => {
    const onErrorChange = vi.fn();
    const { rerender } = render(
      <PreviewHarness
        previewFiles={files}
        refreshKey={0}
        onErrorChange={onErrorChange}
      />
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
          message: "临时错误",
        },
        source: iframe.contentWindow ?? null,
      })
    );
    await screen.findByText("预览运行错误：临时错误");

    rerender(
      <PreviewHarness
        previewFiles={files}
        refreshKey={1}
        onErrorChange={onErrorChange}
      />
    );

    await waitFor(() => {
      expect(
        screen.queryByText("预览运行错误：临时错误")
      ).not.toBeInTheDocument();
      expect(onErrorChange).toHaveBeenLastCalledWith(null);
    });
  });
});
