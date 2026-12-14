"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import type { SchoolSocials } from "@/lib/school-branding";
import { SchoolMark } from "./SchoolMark";
import { SocialLinks } from "./SocialLinks";

/**
 * Le logo de l'école, en haut à gauche. Le toucher ouvre ses réseaux
 * (Facebook, Instagram, TikTok, site) pour suivre son actualité.
 *
 * Panneau rendu par PORTAIL dans `document.body` : l'en-tête est un
 * conteneur à part, et un panneau fixe placé dedans se positionnerait par
 * rapport à lui (voir CLAUDE.md, « Panneaux fixed »). Et comme il n'est plus
 * un descendant du bouton, la fermeture au clic extérieur teste AUSSI le
 * panneau.
 */
export function SchoolIdentityButton({
  logoUrl,
  schoolName,
  socials,
  size = 32,
}: {
  logoUrl?: string | null;
  schoolName: string;
  socials: SchoolSocials;
  size?: number;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      const target = e.target as Node;
      if (btnRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`${t("school.follow")} — ${schoolName}`}
        className="block shrink-0"
      >
        <SchoolMark logoUrl={logoUrl} size={size} />
      </button>
      {open &&
        mounted &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label={t("school.follow")}
            className="fixed inset-x-4 top-16 z-50 mx-auto max-w-sm rounded-xl border border-trait bg-white p-4 shadow-pop animate-slide-up md:start-4 md:end-auto md:mx-0 md:w-80"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <SchoolMark logoUrl={logoUrl} size={40} />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold text-texte">{schoolName}</p>
                  <p className="text-xs text-texte-2">{t("school.follow")}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-trait text-texte-2"
                aria-label={t("common.close")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <SocialLinks socials={socials} websiteLabel={t("school.website")} className="mt-4" />
          </div>,
          document.body,
        )}
    </>
  );
}
