"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { LOCALES, LOCALE_LABELS, type Locale } from "@/lib/i18n/locales";

/**
 * Sélecteur de langue du site public, dans le style de la maquette.
 * Les trois langues sont réelles : `setLocale` pose le cookie et recharge
 * la page, comme partout ailleurs dans l'application.
 */
export function SiteLang({ variant, label }: { variant: "menu" | "inline" | "quick"; label: string }) {
  const { locale, setLocale } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("click", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const choose = (l: Locale) => {
    setOpen(false);
    if (l !== locale) setLocale(l);
  };

  // Bascule directe français / arabe, à côté du menu : les deux langues des
  // familles en un toucher. L'anglais reste dans le menu.
  if (variant === "quick") {
    const quick: Locale[] = ["fr", "ar"];
    return (
      <div className="lang-quick" role="group" aria-label={label}>
        {quick.map((l) => (
          <button
            key={l}
            type="button"
            lang={l}
            aria-pressed={l === locale}
            className={l === locale ? "is-active" : undefined}
            onClick={() => choose(l)}
          >
            {l === "fr" ? "FR" : "ع"}
          </button>
        ))}
      </div>
    );
  }

  if (variant === "inline") {
    return (
      <div className="mmenu-langs" role="group" aria-label={label}>
        {LOCALES.map((l) =>
          l === locale ? (
            <span key={l} className="is-active" lang={l}>
              {LOCALE_LABELS[l]}
            </span>
          ) : (
            <button key={l} type="button" lang={l} onClick={() => choose(l)}>
              {LOCALE_LABELS[l]}
            </button>
          ),
        )}
      </div>
    );
  }

  return (
    <div ref={ref} className={open ? "lang is-open" : "lang"}>
      <button
        className="pill lang-btn"
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
      >
        {locale.toUpperCase()}
        <svg className="ico ico-sm" aria-hidden>
          <use href="#i-chevron" />
        </svg>
      </button>
      <div className="lang-menu" role="menu">
        {LOCALES.map((l) => (
          <button
            key={l}
            type="button"
            role="menuitem"
            lang={l}
            className={l === locale ? "is-active" : undefined}
            onClick={() => choose(l)}
          >
            {LOCALE_LABELS[l]}
          </button>
        ))}
      </div>
    </div>
  );
}
