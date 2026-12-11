"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  DEFAULT_LOCALE,
  t as translate,
  type DictionaryKey,
  type Locale,
} from "./dictionary";
import { dirOf, isLocale } from "./locales";

const STORAGE_KEY = "madrasati:locale";
const COOKIE_NAME = "madrasati_locale";
/** Posé quand la personne choisit elle-même sa langue (voir server.ts). */
const CHOSEN_COOKIE = "madrasati_locale_chosen";
const CHOSEN_KEY = "madrasati:locale-chosen";
const YEAR = 60 * 60 * 24 * 365;

function setLocaleCookie(locale: Locale) {
  try {
    // 1 year, root path, lax SameSite so it travels with normal navigation.
    document.cookie = `${COOKIE_NAME}=${locale}; path=/; max-age=${YEAR}; samesite=lax`;
  } catch {
    /* ignore */
  }
}

function markChosen() {
  try {
    document.cookie = `${CHOSEN_COOKIE}=1; path=/; max-age=${YEAR}; samesite=lax`;
    localStorage.setItem(CHOSEN_KEY, "1");
  } catch {
    /* ignore */
  }
}

type Ctx = {
  locale: Locale;
  /**
   * `explicit: false` = changement imposé par l'école (langue retirée, ou
   * langue par défaut). Il ne compte pas comme un choix de la personne.
   */
  setLocale: (l: Locale, opts?: { explicit?: boolean }) => void;
  t: (k: DictionaryKey) => string;
  dir: "ltr" | "rtl";
};

const I18nContext = createContext<Ctx | null>(null);

/**
 * Wraps the app and provides a global `useTranslation` hook.
 *
 * The provider is mounted in the root layout. Locale is persisted in
 * localStorage and the document's `lang` + `dir` attributes are updated
 * whenever it changes — so Arabic flips the entire UI to RTL.
 */
export function LanguageProvider({
  children,
  initialLocale = DEFAULT_LOCALE,
}: {
  children: React.ReactNode;
  /**
   * Resolved on the server from the locale cookie and passed down by the
   * root layout, so the first client render already matches the server
   * markup. Without it the provider started at a hardcoded locale and
   * every Arabic user saw one French LTR frame before the flip.
   */
  initialLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  // Reconcile with localStorage once on mount, then mirror to the cookie so
  // server components agree with the client on the next navigation.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isLocale(saved)) {
        if (saved !== initialLocale) setLocaleState(saved);
        setLocaleCookie(saved);
      } else {
        // First ever visit: persist whatever the server decided.
        setLocaleCookie(initialLocale);
      }
    } catch {
      /* ignore */
    }
  }, [initialLocale]);

  // Sync <html lang> + dir whenever locale changes.
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("lang", locale);
    root.setAttribute("dir", dirOf(locale));
  }, [locale]);

  const setLocale = useCallback((l: Locale, opts?: { explicit?: boolean }) => {
    if (opts?.explicit !== false) markChosen();
    setLocaleState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
    setLocaleCookie(l);
    // Force a soft refresh so server components re-render in the new
    // language without waiting for the next navigation.
    if (typeof window !== "undefined") {
      // Use setTimeout to let React state flush first.
      setTimeout(() => {
        try {
          window.location.reload();
        } catch {
          /* ignore */
        }
      }, 50);
    }
  }, []);

  const value: Ctx = {
    locale,
    setLocale,
    t: (k: DictionaryKey) => translate(locale, k),
    dir: dirOf(locale),
  };

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useTranslation() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    // Used outside the provider (e.g. a stray server component): fall back
    // to the app default rather than to French.
    return {
      locale: DEFAULT_LOCALE,
      setLocale: () => {},
      t: (k: DictionaryKey) => translate(DEFAULT_LOCALE, k),
      dir: dirOf(DEFAULT_LOCALE),
    };
  }
  return ctx;
}
