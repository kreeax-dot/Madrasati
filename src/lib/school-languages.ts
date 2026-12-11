import { LOCALES, isLocale, type Locale } from "@/lib/i18n/locales";

/**
 * Les langues d'une école, choisies par le super-admin.
 *
 * Rangées dans `schools.features` (jsonb), à côté des modules activés :
 * c'est un réglage d'école comme un autre, et ça évite une migration.
 *
 *   features.languages       → langues proposées (au moins une)
 *   features.defaultLanguage → langue de qui n'a rien choisi
 *
 * Absentes = les trois langues, français par défaut : une école créée
 * avant ce réglage garde exactement le comportement d'avant, avec
 * l'anglais en plus.
 */
export type SchoolLanguages = { enabled: Locale[]; defaultLocale: Locale };

export const ALL_LANGUAGES: SchoolLanguages = {
  enabled: [...LOCALES],
  defaultLocale: "fr",
};

export function schoolLanguages(features: unknown): SchoolLanguages {
  const f = (features ?? {}) as Record<string, unknown>;
  const raw = Array.isArray(f.languages) ? f.languages : null;
  // L'ordre suit toujours LOCALES : le sélecteur ne change pas de forme
  // selon l'ordre dans lequel le super-admin a coché les cases.
  const enabled = raw
    ? LOCALES.filter((l) => raw.includes(l))
    : [...ALL_LANGUAGES.enabled];
  if (enabled.length === 0) return ALL_LANGUAGES;
  const wanted = isLocale(f.defaultLanguage) ? f.defaultLanguage : "fr";
  return {
    enabled,
    defaultLocale: enabled.includes(wanted) ? wanted : enabled[0],
  };
}
