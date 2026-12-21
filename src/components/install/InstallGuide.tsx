"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ChevronDown, Copy, MoreVertical, Share, SquarePlus, X } from "lucide-react";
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

/** Vraie bande d'écran d'iPhone, avec le bouton à toucher entouré (en %). */
type Shot = { src: string; w: number; h: number; x: number; ring: number };
const SHOTS: Shot[] = [
  { src: "/install/ios-1.jpg", w: 863, h: 120, x: 48.7, ring: 13 },
  { src: "/install/ios-2.jpg", w: 845, h: 170, x: 85.4, ring: 19 },
  { src: "/install/ios-3.jpg", w: 837, h: 112, x: 50, ring: 99 },
  { src: "/install/ios-4.jpg", w: 923, h: 125, x: 84.8, ring: 24 },
];

type Step = { icon: React.ReactNode; text: DictionaryKey; label?: string; hint?: DictionaryKey; shot?: Shot };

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
  // Depuis Safari 26, « Sur l'écran d'accueil » se cache derrière une flèche
  // du menu Partager, et Partager lui-même parfois derrière « ••• » (selon
  // le réglage de la barre, que la page ne peut pas connaître).
  const safari = /iPhone/.test(ua) && !/CriOS|FxiOS|EdgiOS|GSA/.test(ua);
  const newSafari = safari && Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0) >= 26;
  // Les images viennent d'un iPhone en français : ailleurs, les dessins.
  const shots = mode === "ios" && newSafari && L === LABELS.fr;
  const ic = "h-6 w-6";

  const drawn: Step[] =
    mode === "ios"
      ? [
          {
            icon: <Share className={ic} strokeWidth={2} />,
            text: safari ? "install.ios.shareBottom" : "install.touch",
            label: L.share,
            hint: newSafari ? "install.ios.moreHint" : undefined,
          },
          ...(newSafari
            ? [{ icon: <ChevronDown className={ic} strokeWidth={2.4} />, text: "install.ios.arrow" } as Step]
            : []),
          { icon: <SquarePlus className={ic} strokeWidth={2} />, text: newSafari ? "install.touch" : "install.ios.scroll", label: L.home },
          { icon: <span className="text-sm font-bold">{L.add}</span>, text: "install.ios.add", label: L.add },
        ]
      : [
          { icon: <MoreVertical className={ic} strokeWidth={2.4} />, text: "install.android.menu" },
          { icon: <SquarePlus className={ic} strokeWidth={2} />, text: "install.touch", label: L.android },
          { icon: <span className="text-sm font-bold">{L.install}</span>, text: "install.touch", label: L.install },
        ];

  const steps = shots ? drawn.map((st, i) => ({ ...st, shot: SHOTS[i] })) : drawn;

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
            <ol className="mt-4 space-y-2.5">
              {steps.map((s, i) => (
                <li key={i} className="rounded-lg border-[1.5px] border-trait p-3">
                  <div className="flex items-center gap-3">
                    <span className="font-display text-xl font-extrabold text-encre">{i + 1}</span>
                    {!s.shot && (
                      <span className="grid h-12 min-w-12 shrink-0 place-items-center rounded-lg bg-seyes px-2 text-bleu">
                        {s.icon}
                      </span>
                    )}
                    <span className="min-w-0 text-base leading-snug text-texte">
                      {t(s.text)} {s.label && <bdi className="font-bold">{s.label}</bdi>}
                    </span>
                  </div>
                  {s.shot && (
                    <div dir="ltr" className="relative mt-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.shot.src} width={s.shot.w} height={s.shot.h} alt="" className="block h-auto w-full rounded-lg" />
                      <span
                        aria-hidden
                        className="absolute inset-y-0.5 rounded-lg border-[3px] border-bleu ring-2 ring-white"
                        style={{ width: `${s.shot.ring}%`, left: `${s.shot.x - s.shot.ring / 2}%` }}
                      />
                    </div>
                  )}
                  {s.hint && <p className="mt-1.5 text-[13px] leading-snug text-texte-2">{t(s.hint)}</p>}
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
        {mode === "ios" && safari && !newSafari && (
          <div dir="ltr" className={`mt-3 flex text-bleu justify-center`} aria-hidden>
            <ArrowDown className="h-8 w-8 motion-safe:animate-bounce" strokeWidth={2.4} />
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
