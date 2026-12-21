"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, Copy, MoreHorizontal, MoreVertical, Share, SquarePlus, X } from "lucide-react";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import type { DictionaryKey } from "@/lib/i18n/dictionary";
import { onOpenInstall, useInstallMode } from "@/lib/install";

/**
 * Le guide « Ajouter à l'accueil » : trois gestes, un dessin par geste.
 *
 * Il s'adresse à des personnes peu à l'aise avec le téléphone : grandes
 * lettres, le bouton À CHERCHER dessiné tel qu'il apparaît, rien d'autre.
 * Le nom des boutons suit la langue DU TÉLÉPHONE, pas celle de l'app : un
 * iPhone en anglais affiche « Add to Home Screen » même si Madrasati est en
 * français.
 */
const LABELS = {
  fr: { share: "Partager", home: "Sur l'écran d'accueil", add: "Ajouter", android: "Ajouter à l'écran d'accueil", install: "Installer" },
  en: { share: "Share", home: "Add to Home Screen", add: "Add", android: "Add to Home screen", install: "Install" },
  ar: { share: "مشاركة", home: "إضافة إلى الشاشة الرئيسية", add: "إضافة", android: "إضافة إلى الشاشة الرئيسية", install: "تثبيت" },
} as const;

type Step = { icon: React.ReactNode; text: DictionaryKey; label?: string; hint?: DictionaryKey };

export function InstallGuide() {
  const { t } = useTranslation();
  const mode = useInstallMode();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => onOpenInstall(() => setOpen(true)), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open || mode === "loading") return null;

  const ua = navigator.userAgent;
  const lang = navigator.language.slice(0, 2) as keyof typeof LABELS;
  const L = LABELS[lang] ?? LABELS.fr;
  // Safari 26 range « Partager » derrière « ••• » ; avant, il est en bas.
  const safari = /iPhone/.test(ua) && !/CriOS|FxiOS|EdgiOS|GSA/.test(ua);
  const newSafari = safari && Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0) >= 26;
  const ic = "h-6 w-6";

  const steps: Step[] =
    mode === "ios"
      ? [
          ...(newSafari
            ? [{ icon: <MoreHorizontal className={ic} strokeWidth={2.4} />, text: "install.ios.more", hint: "install.ios.moreHint" } as Step]
            : []),
          { icon: <Share className={ic} strokeWidth={2} />, text: newSafari || !safari ? "install.touch" : "install.ios.shareBottom", label: L.share },
          { icon: <SquarePlus className={ic} strokeWidth={2} />, text: "install.ios.scroll", label: L.home },
          { icon: <span className="text-sm font-bold">{L.add}</span>, text: "install.ios.add", label: L.add },
        ]
      : [
          { icon: <MoreVertical className={ic} strokeWidth={2.4} />, text: "install.android.menu" },
          { icon: <SquarePlus className={ic} strokeWidth={2} />, text: "install.touch", label: L.android },
          { icon: <span className="text-sm font-bold">{L.install}</span>, text: "install.touch", label: L.install },
        ];

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-labelledby="install-title">
      <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
      <div className="safe-bottom absolute inset-x-0 bottom-0 mx-auto max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-xl border border-trait bg-white p-5 lg:bottom-auto lg:top-24 lg:rounded-xl">
        <div className="flex items-start justify-between gap-3">
          <h2 id="install-title" className="font-display text-[22px] font-extrabold leading-tight text-encre">
            {t(mode === "installed" ? "install.doneTitle" : mode === "inapp" ? "install.inappTitle" : "install.guideTitle")}
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t("install.close")}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-creme text-texte-2"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {mode === "installed" ? (
          <p className="mt-3 text-base leading-relaxed text-texte">{t("install.doneBody")}</p>
        ) : mode === "inapp" ? (
          <>
            <p className="mt-3 text-base leading-relaxed text-texte">
              {t(/iPhone|iPad/.test(ua) ? "install.inappIos" : "install.inappAndroid")}
            </p>
            <button
              type="button"
              className="btn-primary mt-4 w-full py-3 text-base"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(`${window.location.origin}/login`);
                  setCopied(true);
                } catch {}
              }}
            >
              <Copy className="h-4 w-4" />
              {t(copied ? "install.copied" : "install.copy")}
            </button>
            <p dir="ltr" className="mt-2 select-all text-center text-sm font-semibold text-texte-2">
              {window.location.host}/login
            </p>
          </>
        ) : (
          <>
            <ol className="mt-4 space-y-3">
              {steps.map((s, i) => (
                <li key={i} className="flex items-center gap-3 rounded-lg border-[1.5px] border-trait p-3">
                  <span className="font-display text-xl font-extrabold text-encre">{i + 1}</span>
                  <span className="grid h-12 min-w-12 shrink-0 place-items-center rounded-lg bg-seyes px-2 text-bleu">
                    {s.icon}
                  </span>
                  <span className="min-w-0 text-base leading-snug text-texte">
                    {t(s.text)} {s.label && <bdi className="font-bold">{s.label}</bdi>}
                    {s.hint && <span className="mt-0.5 block text-[13px] text-texte-2">{t(s.hint)}</span>}
                  </span>
                </li>
              ))}
            </ol>
            {mode === "ios" && <p className="mt-3 text-[13px] leading-relaxed text-texte-2">{t("install.ios.after")}</p>}
          </>
        )}
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost mt-3 w-full py-3">
          {t(mode === "installed" ? "install.close" : "install.later")}
        </button>
        {/* Où regarder : la barre de Safari est juste sous cette feuille. */}
        {mode === "ios" && safari && (
          <div dir="ltr" className={`mt-3 flex text-bleu ${newSafari ? "justify-end pe-2" : "justify-center"}`} aria-hidden>
            <ArrowDown className="h-8 w-8 motion-safe:animate-bounce" strokeWidth={2.4} />
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
