"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Compass, Globe, Smartphone, X } from "lucide-react";
import { startInstall, useInstallMode } from "@/lib/install";
import { startTour } from "@/components/onboarding/OnboardingTour";
import { LogoutButton } from "./LogoutButton";
import { initials } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import type { UserRole } from "@/types/database";
import { LOCALES, LOCALE_LABELS, type Locale } from "@/lib/i18n/locales";

export function UserMenu({
  fullName,
  email,
  role,
  languages = [...LOCALES],
}: {
  fullName: string;
  email: string;
  role: UserRole;
  /** Langues proposées par l'école de la personne. */
  languages?: Locale[];
}) {
  const { locale, setLocale, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const installMode = useInstallMode();
  const ref = useRef<HTMLDivElement>(null);
  // Référence du panneau lui-même : il vit dans `document.body`, pas sous
  // `ref`. Sans elle, un clic DANS le panneau est vu comme un clic dehors.
  const panelRef = useRef<HTMLDivElement>(null);
  // `createPortal` n'existe pas au rendu serveur : on n'ouvre le panneau
  // qu'une fois monté côté navigateur.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const roleLabel =
    role === "super_admin"
      ? t("role.super_admin")
      : role === "director"
        ? t("role.director")
        : role === "parent"
          ? t("role.parent")
          : role === "teacher"
            ? t("role.teacher")
            : t("role.student");

  /**
   * Fermeture au clic extérieur.
   *
   * Le panneau étant rendu dans `document.body` (voir le portail plus bas),
   * il n'est PAS un descendant de `ref`. Ne tester que `ref` revenait à
   * traiter chaque clic dans le panneau comme un clic dehors : le menu se
   * fermait sur le `mousedown`, et le `click` du bouton n'arrivait jamais —
   * ni la déconnexion, ni le changement de langue.
   */
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (ref.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        data-tour="profile"
        className="flex h-9 w-9 items-center justify-center rounded-md bg-bleu text-[13px] font-semibold text-white active:bg-brand-800"
        aria-label="Profil"
      >
        {initials(fullName)}
      </button>

      {open &&
        mounted &&
        /**
         * Le panneau est monté dans `document.body`, pas à côté du bouton.
         *
         * L'en-tête porte `backdrop-blur`. Un élément filtré devient le bloc
         * conteneur de ses descendants `position: fixed` : `bottom-0` ne
         * visait donc pas le bas de l'écran mais le bas de l'en-tête, et la
         * feuille — bouton de déconnexion compris — s'affichait collée en
         * haut. Le portail la sort de cet ancêtre.
         */
        createPortal(
        <>
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-slate-900/30 md:hidden"
          />
          <div
            ref={panelRef}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-md rounded-t-xl border border-trait bg-white pb-2 shadow-pop safe-bottom md:left-auto md:right-4 md:top-16 md:bottom-auto md:mx-0 md:w-72 md:rounded-xl"
          >
            <div className="flex items-center gap-3 border-b border-slate-100 p-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-md bg-seyes text-sm font-semibold text-encre">
                {initials(fullName)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {fullName}
                </p>
                <p className="truncate text-xs text-slate-500">{email}</p>
                <p className="mt-1 inline-flex rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-600">
                  {roleLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500 md:hidden"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {/* Une seule langue proposée par l'école : rien à choisir. */}
            {languages.length > 1 && (
              <div className="border-b border-trait p-3">
                <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-texte-2">
                  <Globe className="h-3 w-3" />
                  {t("lang.label")}
                </p>
                <div
                  className="grid gap-1 rounded-md border border-trait bg-white p-1"
                  style={{ gridTemplateColumns: `repeat(${languages.length}, minmax(0, 1fr))` }}
                >
                  {languages.map((l) => (
                    <button
                      key={l}
                      type="button"
                      lang={l}
                      onClick={() => setLocale(l)}
                      aria-pressed={locale === l}
                      className={`rounded py-1.5 text-sm font-medium transition ${
                        locale === l ? "bg-encre text-white" : "text-texte-2 hover:text-encre"
                      }`}
                    >
                      {LOCALE_LABELS[l]}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="p-2">
              {/* Le guide de première visite peut être revu à tout moment
                  par les familles, les élèves et la direction. */}
              {(role === "parent" || role === "student" || role === "director") && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    startTour();
                  }}
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-texte transition hover:bg-slate-50"
                >
                  <Compass className="h-4 w-4 text-encre" strokeWidth={1.6} />
                  {t("tour.replay")}
                </button>
              )}
              {/* Toujours disponible ici, même après « Plus tard ». */}
              {!["loading", "installed", "none"].includes(installMode) && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    startInstall();
                  }}
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-texte transition hover:bg-slate-50"
                >
                  <Smartphone className="h-4 w-4 text-encre" strokeWidth={1.6} />
                  {t("install.button")}
                </button>
              )}
              <LogoutButton variant="menu" />
            </div>
          </div>
        </>,
          document.body,
        )}
    </div>
  );
}
