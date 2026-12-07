export type ThemeMode = "light" | "dark";
export type ThemeAccent =
  | "indigo"
  | "violet"
  | "emerald"
  | "sky"
  | "amber"
  | "rose"
  | "teal"
  | "slate";

export const MODE_COOKIE = "blnk_mode";
export const ACCENT_COOKIE = "blnk_accent";

export interface ColorPalette {
  key: ThemeAccent;
  label: string;
  pair: string;
  color: string;
  secondary: string;
}

export const ACCENTS: ColorPalette[] = [
  {
    key: "indigo",
    label: "Indigo × Cyan",
    pair: "Electric Indigo & Cyan",
    color: "#4f46e5",
    secondary: "#06b6d4",
  },
  {
    key: "violet",
    label: "Violet × Pink",
    pair: "Royal Violet & Magenta",
    color: "#7c3aed",
    secondary: "#ec4899",
  },
  {
    key: "emerald",
    label: "Emerald × Teal",
    pair: "Forest Emerald & Teal",
    color: "#059669",
    secondary: "#14b8a6",
  },
  {
    key: "sky",
    label: "Sky × Cobalt",
    pair: "Arctic Sky & Cobalt",
    color: "#0284c7",
    secondary: "#6366f1",
  },
  {
    key: "amber",
    label: "Amber × Coral",
    pair: "Sunset Amber & Coral",
    color: "#d97706",
    secondary: "#e11d48",
  },
  {
    key: "rose",
    label: "Rose × Plum",
    pair: "Crimson Rose & Plum",
    color: "#e11d48",
    secondary: "#9333ea",
  },
  {
    key: "teal",
    label: "Teal × Gold",
    pair: "Deep Teal & Gold",
    color: "#0d9488",
    secondary: "#f59e0b",
  },
  {
    key: "slate",
    label: "Slate × Azure",
    pair: "Midnight Slate & Azure",
    color: "#334155",
    secondary: "#3b82f6",
  },
];

const MODES: ThemeMode[] = ["light", "dark"];

export function parseMode(value: string | undefined | null): ThemeMode {
  const v = (value ?? "light") as ThemeMode;
  return MODES.includes(v) ? v : "light";
}

export function parseAccent(value: string | undefined | null): ThemeAccent {
  return ACCENTS.some((a) => a.key === value) ? (value as ThemeAccent) : "indigo";
}

export function setThemeCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
}
