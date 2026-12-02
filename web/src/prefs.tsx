import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { translate, type CopyKey, type Locale } from "./i18n";

export type Theme = "light" | "dark";

type Prefs = {
  locale: Locale;
  theme: Theme;
  setLocale: (locale: Locale) => void;
  setTheme: (theme: Theme) => void;
  t: (key: CopyKey, vars?: Record<string, string | number>) => string;
};

const Ctx = createContext<Prefs | null>(null);

function storedLocale(): Locale {
  return localStorage.getItem("nsedo.locale") === "en" ? "en" : "bn";
}

function storedTheme(): Theme {
  return localStorage.getItem("nsedo.theme") === "dark" ? "dark" : "light";
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(storedLocale);
  const [theme, setTheme] = useState<Theme>(storedTheme);
  useEffect(() => {
    document.documentElement.lang = locale === "bn" ? "bn" : "en";
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("nsedo.locale", locale);
    localStorage.setItem("nsedo.theme", theme);
  }, [locale, theme]);
  const value = useMemo<Prefs>(
    () => ({
      locale,
      theme,
      setLocale,
      setTheme,
      t: (key, vars) => translate(locale, key, vars),
    }),
    [locale, theme],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs() {
  const value = useContext(Ctx);
  if (!value) throw new Error("Prefs missing");
  return value;
}
