import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { dictionaries, type Key, type Lang } from "./dict";

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: Key, vars?: Record<string, string | number>) => string;
  /** Picks the right name from an API object like { uz, ru, en }. */
  pick: (names?: { uz: string; ru: string; en: string } | null) => string;
};

const I18nContext = createContext<Ctx | null>(null);

const saved = localStorage.getItem("language") as Lang | null;

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(saved && saved in dictionaries ? saved : "uz");

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = (l: Lang) => {
    localStorage.setItem("language", l);
    setLangState(l);
  };

  const t = useCallback(
    (key: Key, vars?: Record<string, string | number>) => {
      let s = dictionaries[lang][key] ?? dictionaries.en[key] ?? key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
      return s;
    },
    [lang]
  );

  const pick = useCallback((n?: { uz: string; ru: string; en: string } | null) => (n ? n[lang] : ""), [lang]);

  return <I18nContext.Provider value={{ lang, setLang, t, pick }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
