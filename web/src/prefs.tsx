import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { translate, type CopyKey, type Locale } from "./i18n";

export type Theme = "light" | "dark";
export type UiSize = "sm" | "md" | "lg" | "xl";

type Prefs = {
  locale: Locale;
  theme: Theme;
  size: UiSize;
  setLocale: (locale: Locale) => void;
  setTheme: (theme: Theme) => void;
  setSize: (size: UiSize) => void;
  t: (key: CopyKey, vars?: Record<string, string | number>) => string;
};

const Ctx = createContext<Prefs | null>(null);

function storedLocale(): Locale {
  return localStorage.getItem("nsedo.locale") === "en" ? "en" : "bn";
}

function storedTheme(): Theme {
  return localStorage.getItem("nsedo.theme") === "dark" ? "dark" : "light";
}

function storedSize(): UiSize {
  const saved = localStorage.getItem("nsedo.size");
  if (saved === "sm" || saved === "md" || saved === "lg" || saved === "xl") return saved;
  return "md";
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(storedLocale);
  const [theme, setTheme] = useState<Theme>(storedTheme);
  const [size, setSize] = useState<UiSize>(storedSize);
  useEffect(() => {
    document.documentElement.lang = locale === "bn" ? "bn" : "en";
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.size = size;
    localStorage.setItem("nsedo.locale", locale);
    localStorage.setItem("nsedo.theme", theme);
    localStorage.setItem("nsedo.size", size);
  }, [locale, theme, size]);
  const value = useMemo<Prefs>(
    () => ({
      locale,
      theme,
      size,
      setLocale,
      setTheme,
      setSize,
      t: (key, vars) => translate(locale, key, vars),
    }),
    [locale, theme, size],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs() {
  const value = useContext(Ctx);
  if (!value) throw new Error("Prefs missing");
  return value;
}
