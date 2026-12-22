"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import { getMessages } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/types";
import {
  LOCALE_COOKIE,
  SIDEBAR_COOKIE,
  THEME_COOKIE,
  type PreferencesContextValue,
  type Theme,
} from "@/lib/preferences";

const fallback: PreferencesContextValue = {
  locale: "zh-CN",
  messages: getMessages("zh-CN"),
  theme: "dark",
  sidebarCollapsed: false,
  setLocale: () => undefined,
  toggleLocale: () => undefined,
  setTheme: () => undefined,
  toggleTheme: () => undefined,
  setSidebarCollapsed: () => undefined,
  toggleSidebar: () => undefined,
};

const PreferencesContext = createContext<PreferencesContextValue>(fallback);

function writePreferenceCookie(name: string, value: string): void {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export function PreferencesProvider({
  initialLocale,
  initialTheme,
  initialSidebarCollapsed,
  children,
}: {
  initialLocale: Locale;
  initialTheme: Theme;
  initialSidebarCollapsed: boolean;
  children: ReactNode;
}) {
  const [locale, setLocale] = useState(initialLocale);
  const [theme, setTheme] = useState(initialTheme);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    initialSidebarCollapsed
  );

  useEffect(() => {
    document.documentElement.lang = locale;
    writePreferenceCookie(LOCALE_COOKIE, locale);
  }, [locale]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    writePreferenceCookie(THEME_COOKIE, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.sidebarCollapsed = sidebarCollapsed
      ? "true"
      : "false";
    writePreferenceCookie(SIDEBAR_COOKIE, sidebarCollapsed ? "1" : "0");
  }, [sidebarCollapsed]);

  const toggleLocale = useCallback(() => {
    setLocale((current) => (current === "zh-CN" ? "en-US" : "zh-CN"));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((current) => !current);
  }, []);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      locale,
      messages: getMessages(locale),
      theme,
      sidebarCollapsed,
      setLocale,
      toggleLocale,
      setTheme,
      toggleTheme,
      setSidebarCollapsed,
      toggleSidebar,
    }),
    [locale, sidebarCollapsed, theme, toggleLocale, toggleSidebar, toggleTheme]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext);
}
