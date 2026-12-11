"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, Check, Loader2 } from "lucide-react";
import { adminSetSchoolLanguages } from "@/app/actions/console";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { LOCALES, LOCALE_LABELS, type Locale } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils";

/**
 * Langues d'une école, réglées par le super-admin.
 *
 * Une ligne par langue : « Proposée » (case) et « Par défaut » (bouton
 * radio). Décocher la langue par défaut la fait passer à la première langue
 * restante — l'écran ne peut jamais montrer un état impossible.
 */
export function LanguageSettings({
  schoolId,
  initialEnabled,
  initialDefault,
}: {
  schoolId: string;
  initialEnabled: Locale[];
  initialDefault: Locale;
}) {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState<Locale[]>(initialEnabled);
  const [def, setDef] = useState<Locale>(initialDefault);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const dirty =
    def !== initialDefault ||
    enabled.length !== initialEnabled.length ||
    enabled.some((l) => !initialEnabled.includes(l));

  function toggle(l: Locale) {
    setSaved(false);
    setError(null);
    if (enabled.includes(l)) {
      if (enabled.length === 1) return setError(t("langs.atLeastOne"));
      const next = enabled.filter((x) => x !== l);
      setEnabled(next);
      if (def === l) setDef(next[0]);
    } else {
      setEnabled(LOCALES.filter((x) => x === l || enabled.includes(x)));
    }
  }

  function pickDefault(l: Locale) {
    setSaved(false);
    setError(null);
    setDef(l);
    // Choisir une langue par défaut la propose forcément.
    if (!enabled.includes(l)) {
      setEnabled(LOCALES.filter((x) => x === l || enabled.includes(x)));
    }
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const res = await adminSetSchoolLanguages(schoolId, enabled, def);
      if (!res.ok) return setError(res.error);
      setSaved(true);
    });
  }

  return (
    <div className="space-y-3">
      <p className="text-xs leading-relaxed text-texte-2">{t("langs.hint")}</p>
      <ul className="card divide-y divide-trait">
        {LOCALES.map((l) => {
          const on = enabled.includes(l);
          return (
            <li key={l} className="flex items-center gap-4 px-4 py-3">
              <span lang={l} className="min-w-0 flex-1 text-sm font-semibold text-texte">
                {LOCALE_LABELS[l]}
              </span>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-texte-2">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => toggle(l)}
                  className="h-4 w-4 accent-[#1E3A7B]"
                />
                {t("langs.enabled")}
              </label>
              <label
                className={cn(
                  "flex cursor-pointer items-center gap-2 text-xs",
                  def === l ? "font-semibold text-encre" : "text-texte-2",
                )}
              >
                <input
                  type="radio"
                  name={`default-lang-${schoolId}`}
                  checked={def === l}
                  onChange={() => pickDefault(l)}
                  className="h-4 w-4 accent-[#1E3A7B]"
                />
                {t("langs.default")}
              </label>
            </li>
          );
        })}
      </ul>

      {error && (
        <div className="flex items-start gap-2 rounded-md bg-marge-bg px-3 py-2 text-xs text-marge">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={pending || !dirty}
          className="btn-primary px-4 py-2"
        >
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          {t("common.save")}
        </button>
        {saved && !dirty && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <Check className="h-3.5 w-3.5" />
            {t("langs.saved")}
          </span>
        )}
      </div>
    </div>
  );
}
