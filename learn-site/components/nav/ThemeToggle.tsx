"use client";
import { useEffect, useState } from "react";

type Theme = "light" | "dark" | "auto";

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const stored = (localStorage.getItem("theme") as Theme) || "dark";
    setTheme(stored);
    document.documentElement.dataset.theme = stored;
  }, []);

  function cycle() {
    const next: Theme = theme === "dark" ? "light" : theme === "light" ? "auto" : "dark";
    setTheme(next);
    localStorage.setItem("theme", next);
    document.documentElement.dataset.theme = next;
  }

  const label = theme === "dark" ? "🌙" : theme === "light" ? "☀️" : "🌓";
  return (
    <button
      onClick={cycle}
      className="rounded-lg border border-surface-border bg-surface-1 px-3 py-1.5 text-sm hover:bg-surface-2"
      aria-label={`Theme: ${theme}`}
    >
      {label} {theme}
    </button>
  );
}
