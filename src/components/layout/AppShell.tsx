import type { ReactNode } from "react";

export function AppShell({
  sidebar,
  chat,
  workspace,
}: {
  sidebar: ReactNode;
  chat: ReactNode;
  workspace: ReactNode;
}) {
  return (
    <div className="workbench">
      {sidebar}
      {chat}
      {workspace}
    </div>
  );
}
