/**
 * Les langues de l'application, et ce qui en dépend : sens de lecture,
 * format des dates, libellé dans le sélecteur.
 *
 * Chaque langue est NOMMÉE DANS SA PROPRE LANGUE (« العربية », « English ») :
 * quelqu'un qui ne lit pas la langue affichée doit pouvoir reconnaître la
 * sienne.
 */
export const LOCALES = ["fr", "ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_LABELS: Record<Locale, string> = {
  fr: "Français",
  ar: "العربية",
  en: "English",
};

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}

export function dirOf(locale: Locale): "ltr" | "rtl" {
  return locale === "ar" ? "rtl" : "ltr";
}

/**
 * Étiquette BCP 47 pour `Intl` / `toLocaleDateString`. L'arabe d'Algérie
 * garde les chiffres latins, comme sur les documents scolaires du pays ;
 * l'anglais britannique écrit « 11 Dec 2026 », plus proche de l'usage
 * francophone que l'américain « Dec 11 ».
 */
export function localeTag(locale: Locale): string {
  return locale === "ar" ? "ar-DZ" : locale === "en" ? "en-GB" : "fr-FR";
}
