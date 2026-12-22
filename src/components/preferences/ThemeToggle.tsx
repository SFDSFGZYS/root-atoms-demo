"use client";

import { Moon, Sun } from "lucide-react";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import { IconButton } from "@/components/ui/IconButton";

export function ThemeToggle() {
  const { theme, toggleTheme, messages } = usePreferences();
  const label =
    theme === "dark"
      ? messages.workspace.switchToLight
      : messages.workspace.switchToDark;

  return (
    <IconButton label={label} onClick={toggleTheme}>
      {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
    </IconButton>
  );
}
