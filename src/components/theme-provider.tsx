"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import {
  ACCENTS,
  ACCENT_COOKIE,
  MODE_COOKIE,
  setThemeCookie,
  type ThemeAccent,
  type ThemeMode,
} from "@/lib/theme";

export { ACCENTS };
export type { ThemeAccent, ThemeMode };

interface ThemeContextValue {
  mode: ThemeMode;
  accent: ThemeAccent;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: ThemeAccent) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * `initialMode`/`initialAccent` come from cookies via the root layout, so the
 * provider's first render always matches the server-rendered HTML — no
 * hydration mismatch and no script needed to prevent a theme flash.
 */
export function ThemeProvider({
  children,
  initialMode = "light",
  initialAccent = "indigo",
}: {
  children: ReactNode;
  initialMode?: ThemeMode;
  initialAccent?: ThemeAccent;
}) {
  const [mode, setModeState] = useState<ThemeMode>(initialMode);
  const [accent, setAccentState] = useState<ThemeAccent>(initialAccent);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    document.documentElement.setAttribute("data-bs-theme", m);
    setThemeCookie(MODE_COOKIE, m);
  }, []);

  const setAccent = useCallback((a: ThemeAccent) => {
    setAccentState(a);
    document.documentElement.setAttribute("data-accent", a);
    setThemeCookie(ACCENT_COOKIE, a);
  }, []);

  return (
    <ThemeContext.Provider value={{ mode, accent, setMode, setAccent }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
