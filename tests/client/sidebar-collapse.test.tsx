import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PreferencesProvider } from "@/components/providers/PreferencesProvider";
import { AppShell } from "@/components/layout/AppShell";
import { ProjectSidebar } from "@/components/projects/ProjectSidebar";
import { parseSidebarCollapsedCookie } from "@/lib/preferences";

const project = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "记账系统",
  createdAt: "2026-12-22T00:00:00.000Z",
  updatedAt: "2026-12-22T00:00:00.000Z",
  latestVersion: { number: 1, title: "初始版本" },
  latestRunStatus: "completed" as const,
};

describe("侧栏偏好", () => {
  beforeEach(() => {
    document.cookie = "mica_sidebar_collapsed=; Max-Age=0; Path=/";
  });

  it("解析侧栏 Cookie", () => {
    expect(parseSidebarCollapsedCookie("1")).toBe(true);
    expect(parseSidebarCollapsedCookie("0")).toBe(false);
    expect(parseSidebarCollapsedCookie(undefined)).toBe(false);
  });

  it("收缩后保留项目选择与新建入口", () => {
    const onToggle = vi.fn();
    const onSelect = vi.fn();
    render(
      <PreferencesProvider
        initialLocale="zh-CN"
        initialTheme="dark"
        initialSidebarCollapsed={false}
      >
        <ProjectSidebar
          projects={[project]}
          selectedProjectId={project.id}
          loading={false}
          collapsed
          onToggleCollapsed={onToggle}
          onSelect={onSelect}
          onCreate={vi.fn()}
          onRename={vi.fn()}
          onDelete={vi.fn()}
        />
      </PreferencesProvider>
    );

    expect(
      screen.getByRole("button", { name: "展开项目栏" })
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "新建项目" })
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "新建项目" })
    ).toHaveClass(
      "border-ember-500",
      "bg-ember-500",
      "text-graphite-950",
      "hover:bg-ember-400",
      "hover:text-graphite-950"
    );
    expect(
      screen.getByRole("button", { name: "新建项目" })
    ).not.toHaveClass(
      "border-transparent",
      "hover:bg-graphite-800",
      "hover:text-cream-100"
    );
    expect(screen.queryByText("项目")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "重命名项目" })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "记账系统" }));
    expect(onSelect).toHaveBeenCalledWith(project.id);
    fireEvent.click(screen.getByRole("button", { name: "展开项目栏" }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("AppShell 在收缩时应用布局类", () => {
    render(
      <AppShell
        sidebar={<aside>侧栏</aside>}
        chat={<section>对话</section>}
        workspace={<main>工作区</main>}
        sidebarCollapsed
      />
    );
    expect(screen.getByText("侧栏").parentElement).toHaveClass(
      "workbench-sidebar-collapsed"
    );
  });
});
