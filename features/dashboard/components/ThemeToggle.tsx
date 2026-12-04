"use client";

import { useState } from "react";
import { faMoon, faSun } from "@fortawesome/free-solid-svg-icons";

import { Icon } from "@/features/icons/Icon";

type Theme = "light" | "dark";

export function ThemeToggle({ initialTheme }: { initialTheme: Theme }) {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.getElementById("app-shell")?.setAttribute("data-theme", next);
    document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`;
  }

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={isDark}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className="border-edge bg-surface text-ink hover:bg-lime hover:text-ink grid size-10 place-items-center rounded-full border-2 transition-colors"
    >
      <Icon icon={isDark ? faSun : faMoon} className="size-5" />
    </button>
  );
}
