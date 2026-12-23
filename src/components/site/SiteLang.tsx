"use client";

import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { LOCALES, LOCALE_LABELS, type Locale } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils";

const SHORT: Record<Locale, string> = { fr: "FR", ar: "ع", en: "EN" };

/**
 * Les trois langues en un seul contrôle court, qui tient dans l'en-tête
 * d'un téléphone. `setLocale` pose le cookie et recharge la page.
 */
export function SiteLang({ label }: { label: string }) {
  const { locale, setLocale } = useTranslation();
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-[10px] border-[1.5px] border-trait bg-white p-0.5">
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-label={LOCALE_LABELS[l]}
          aria-pressed={l === locale}
          onClick={() => l !== locale && setLocale(l)}
          className={cn(
            "h-8 min-w-[34px] rounded-[7px] px-1.5 max-[350px]:min-w-[27px] max-[350px]:px-1 font-semibold transition-colors",
            l === "ar" ? "text-base leading-none" : "text-[13px]",
            l === locale ? "bg-encre text-white" : "text-texte-2 hover:text-encre",
          )}
        >
          {SHORT[l]}
        </button>
      ))}
    </div>
  );
}
