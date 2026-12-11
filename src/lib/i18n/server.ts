import { cookies } from "next/headers";
import {
  DEFAULT_LOCALE,
  type Locale,
  t as translate,
  type DictionaryKey,
} from "./dictionary";
import { dirOf, isLocale } from "./locales";

export const LOCALE_COOKIE = "madrasati_locale";

/**
 * Reads the user's locale from a cookie set by the client-side
 * LanguageProvider. This is the only safe way for server components
 * (which can't access localStorage) to know which language to render.
 *
 * The default itself lives in ./dictionary (DEFAULT_LOCALE) so the server
 * and the client provider can never disagree about it — flipping the app
 * to Arabic is a one-line change there.
 */
export function getServerLocale(): Locale {
  try {
    const v = cookies().get(LOCALE_COOKIE)?.value;
    return isLocale(v) ? v : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

/** Server-side translation helper. */
export function st(key: DictionaryKey): string {
  return translate(getServerLocale(), key);
}

export function serverDir(): "ltr" | "rtl" {
  return dirOf(getServerLocale());
}

/**
 * Vrai si la personne a CHOISI sa langue elle-même (sélecteur de la
 * connexion ou du menu). Sinon, la langue par défaut de l'école s'applique.
 */
export const LOCALE_CHOSEN_COOKIE = "madrasati_locale_chosen";
export function hasChosenLocale(): boolean {
  try {
    return cookies().get(LOCALE_CHOSEN_COOKIE)?.value === "1";
  } catch {
    return false;
  }
}
