import type { ReactNode } from "react";

export function AppShell({
  sidebar,
  chat,
  workspace,
  sidebarCollapsed,
}: {
  sidebar: ReactNode;
  chat: ReactNode;
  workspace: ReactNode;
  sidebarCollapsed: boolean;
}) {
  return (
    <div
      className={`workbench ${
        sidebarCollapsed ? "workbench-sidebar-collapsed" : ""
      }`}
      data-sidebar-collapsed={sidebarCollapsed ? "true" : "false"}
    >
      {sidebar}
      {chat}
      {workspace}
    </div>
  );
}
