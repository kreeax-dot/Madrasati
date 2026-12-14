"use client";

import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { LOCALES, LOCALE_LABELS, type Locale } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils";

/**
 * Le choix de la langue, chaque langue écrite dans SA langue : quelqu'un
 * qui ne lit pas le français reconnaît « العربية » sans aide.
 *
 * Sur la connexion et le site public, l'école n'est pas encore connue : les
 * trois langues sont proposées. Une fois connecté, seules celles de l'école
 * restent (voir LocaleGuard et le menu du compte).
 */
export function LanguageSwitch({
  languages = [...LOCALES],
  className,
}: {
  languages?: Locale[];
  className?: string;
}) {
  const { locale, setLocale } = useTranslation();
  return (
    <div
      role="group"
      aria-label="Langue · اللغة · Language"
      className={cn(
        "inline-flex overflow-hidden rounded-md border border-trait bg-white text-sm font-medium",
        className,
      )}
    >
      {languages.map((l, i) => {
        const active = locale === l;
        return (
          <button
            key={l}
            type="button"
            lang={l}
            aria-pressed={active}
            onClick={() => setLocale(l)}
            className={cn(
              "px-3 py-1.5 transition",
              i > 0 && "border-s border-trait",
              active ? "bg-encre text-white" : "text-texte-2 hover:text-encre",
            )}
          >
            {LOCALE_LABELS[l]}
          </button>
        );
      })}
    </div>
  );
}
