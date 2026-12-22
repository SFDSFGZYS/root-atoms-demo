import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { PreferencesProvider } from "@/components/providers/PreferencesProvider";
import {
  LOCALE_COOKIE,
  SIDEBAR_COOKIE,
  THEME_COOKIE,
  parseLocaleCookie,
  parseSidebarCollapsedCookie,
  parseThemeCookie,
} from "@/lib/preferences";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mica",
  description: "通用 AI 应用构建 Agent 工作台",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const store = await cookies();
  const initialLocale = parseLocaleCookie(store.get(LOCALE_COOKIE)?.value);
  const initialTheme = parseThemeCookie(store.get(THEME_COOKIE)?.value);
  const initialSidebarCollapsed = parseSidebarCollapsedCookie(
    store.get(SIDEBAR_COOKIE)?.value
  );

  return (
    <html
      lang={initialLocale}
      data-theme={initialTheme}
      data-sidebar-collapsed={initialSidebarCollapsed ? "true" : "false"}
    >
      <body>
        <PreferencesProvider
          initialLocale={initialLocale}
          initialTheme={initialTheme}
          initialSidebarCollapsed={initialSidebarCollapsed}
        >
          {children}
        </PreferencesProvider>
      </body>
    </html>
  );
}
