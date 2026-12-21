"use client";

import { useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { startInstall, useInstallMode } from "@/lib/install";
import { PushOptIn } from "@/components/push/PushOptIn";

const LATER_KEY = "madrasati:install-later";
const LATER_MS = 14 * 24 * 3600 * 1000;

/**
 * Une seule invitation à la fois en haut de l'accueil : d'abord « Ajouter à
 * l'accueil » (téléphone seulement), puis les notifications. Deux cartes
 * empilées repousseraient l'école sous l'écran.
 */
export function HomePrompts() {
  const { t } = useTranslation();
  const mode = useInstallMode();
  const [snoozed, setSnoozed] = useState<boolean | null>(null);
  const [justLater, setJustLater] = useState(false);
  const [phone, setPhone] = useState(false);

  useEffect(() => {
    setPhone(window.matchMedia("(max-width: 1023px)").matches);
    try {
      setSnoozed(Date.now() - Number(localStorage.getItem(LATER_KEY) ?? 0) < LATER_MS);
    } catch {
      setSnoozed(false);
    }
  }, []);

  if (mode === "loading" || snoozed === null) return null;
  if (justLater) {
    return <p className="text-[13px] text-texte-2">{t("install.laterHint")}</p>;
  }
  const possible = mode !== "installed" && mode !== "none";
  if (!possible || !phone || snoozed) return <PushOptIn />;

  return (
    <section className="card p-4" style={{ boxShadow: "0 2px 0 var(--trait)" }}>
      <div className="flex items-start gap-3">
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg"
          style={{ color: "#2747D9", backgroundColor: "color-mix(in srgb, #2747D9 12%, white)" }}
        >
          <Smartphone className="h-5 w-5" strokeWidth={1.8} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[17px] font-extrabold leading-tight text-encre">
            {t("install.title")}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-texte-2">{t("install.body")}</p>
        </div>
      </div>
      <button type="button" onClick={startInstall} className="btn-primary mt-4 w-full py-3 text-base">
        {t("install.button")}
      </button>
      <button
        type="button"
        onClick={() => {
          try {
            localStorage.setItem(LATER_KEY, String(Date.now()));
          } catch {}
          setJustLater(true);
        }}
        className="mt-1 w-full py-2.5 text-sm font-semibold text-texte-2"
      >
        {t("install.later")}
      </button>
    </section>
  );
}
