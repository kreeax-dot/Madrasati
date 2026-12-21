"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import type { DictionaryKey } from "@/lib/i18n/dictionary";
import { bottomItemsFor } from "@/components/nav/nav-items";
import { cn } from "@/lib/utils";

/**
 * Le guide de première visite : familles, élèves et direction (v66).
 *
 * L'application s'assombrit, un « projecteur » éclaire un élément à la fois
 * — les chiffres, la journée, les modules, chaque onglet du bas, les
 * notifications, le compte — et une fiche dit à quoi il sert. Un parent qui
 * n'a jamais utilisé d'application scolaire repart en sachant où trouver
 * chaque chose, sans avoir à appeler l'école.
 *
 * QUAND IL S'AFFICHE
 *
 * Sur l'accueil, pour un compte créé il y a moins de 30 jours, tant qu'il
 * n'a pas été terminé ou passé sur ce téléphone. Le « déjà vu » est rangé
 * dans le navigateur, pas en base : le guide n'est pas une donnée scolaire,
 * et la règle des 30 jours évite qu'un compte ancien le reçoive en changeant
 * de téléphone. Il se revoit à tout moment depuis le menu du compte.
 *
 * ROBUSTESSE
 *
 * Chaque étape vise un attribut `data-tour`. Une cible absente ou invisible
 * (pas de cours aujourd'hui, barre du bas masquée sur ordinateur) fait
 * simplement sauter l'étape : le guide ne montre jamais un trou.
 */

const START_EVENT = "madrasati:start-tour";
const RECENT_DAYS = 30;

/** Relance le guide depuis n'importe quel composant (menu du compte). */
export function startTour() {
  window.dispatchEvent(new Event(START_EVENT));
}

type Step = {
  /** Valeur de `data-tour` à éclairer ; absente = fiche centrée. */
  target?: string;
  title: DictionaryKey;
  body: DictionaryKey;
};

/** Explication de chaque onglet, par adresse. */
const NAV_BODY: Record<string, DictionaryKey> = {
  "/schedule": "tour.nav.schedule",
  "/homework": "tour.nav.homework",
  "/absences": "tour.nav.absences",
  "/messages": "tour.nav.messages",
  "/payments": "tour.nav.payments",
};

/**
 * Le guide de la direction. Il éclaire les tuiles de l'accueil plutôt que les
 * onglets du bas : ce sont les gestes du quotidien (l'appel, les notes, les
 * paiements) qui parlent à un directeur, et ils n'ont pas tous un onglet.
 * Un module coupé pour l'école n'a pas de tuile : son étape saute.
 */
const DIRECTOR_STEPS: Step[] = [
  { title: "tour.welcome.title", body: "tour.dir.welcome" },
  { target: "stats", title: "tour.stats.title", body: "tour.dir.stats" },
  { target: "alerts", title: "tour.dir.alerts.title", body: "tour.dir.alerts" },
  { target: "nav:/students", title: "nav.students", body: "tour.dir.students" },
  { target: "tile:/schedule", title: "nav.schedule", body: "tour.dir.schedule" },
  { target: "tile:/absences", title: "nav.absences", body: "tour.dir.absences" },
  { target: "tile:/grades", title: "nav.grades", body: "tour.dir.grades" },
  { target: "tile:/payments", title: "nav.payments", body: "tour.dir.payments" },
  { target: "tile:/announcements", title: "nav.announcements", body: "tour.dir.announcements" },
  { target: "tile:/messages", title: "nav.messages", body: "tour.dir.messages" },
  { target: "tile:/teachers", title: "nav.teachers", body: "tour.dir.teachers" },
  { target: "profile", title: "tour.profile.title", body: "tour.profile.body" },
  { title: "tour.end.title", body: "tour.dir.end" },
];

/** Premier élément VISIBLE portant cette cible (barre du bas OU latérale). */
function findTarget(target: string): HTMLElement | null {
  const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`);
  for (const n of Array.from(nodes)) {
    const r = n.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return n;
  }
  return null;
}

type Rect = { top: number; left: number; width: number; height: number };

export function OnboardingTour({
  role,
  userId,
  accountCreatedAt,
}: {
  role: "parent" | "student" | "director";
  userId: string;
  accountCreatedAt: string;
}) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const storageKey = `madrasati:tour-done:${userId}`;

  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [index, setIndex] = useState(0);
  const [steps, setSteps] = useState<Step[]>([]);
  const [rect, setRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState({ w: 0, h: 0 });

  const allSteps = useMemo<Step[]>(() => {
    if (role === "director") return DIRECTOR_STEPS;
    const nav = bottomItemsFor(role)
      .filter((i) => i.href !== "/dashboard" && NAV_BODY[i.href])
      .map<Step>((i) => ({
        target: `nav:${i.href}`,
        title: i.key,
        body: NAV_BODY[i.href],
      }));
    return [
      {
        title: "tour.welcome.title",
        body: role === "parent" ? "tour.welcome.body.parent" : "tour.welcome.body.student",
      },
      { target: "stats", title: "tour.stats.title", body: "tour.stats.body" },
      {
        target: "today",
        title: "tour.today.title",
        body: role === "parent" ? "tour.today.body.parent" : "tour.today.body.student",
      },
      { target: "modules", title: "tour.modules.title", body: "tour.modules.body" },
      ...nav,
      { target: "bell", title: "tour.bell.title", body: "tour.bell.body" },
      { target: "profile", title: "tour.profile.title", body: "tour.profile.body" },
      { title: "tour.end.title", body: "tour.end.body" },
    ];
  }, [role]);

  /** Ne garde que les étapes dont la cible existe à l'écran. */
  const begin = useCallback(() => {
    const usable = allSteps.filter((s) => !s.target || findTarget(s.target));
    setSteps(usable);
    setIndex(0);
    setOpen(true);
  }, [allSteps]);

  useEffect(() => setMounted(true), []);

  // Premier lancement automatique.
  useEffect(() => {
    if (pathname !== "/dashboard") return;
    let seen = false;
    try {
      seen = localStorage.getItem(storageKey) === "1";
    } catch {
      seen = true; // stockage indisponible : on ne harcèle pas à chaque visite
    }
    const ageDays = (Date.now() - new Date(accountCreatedAt).getTime()) / 86400000;
    if (seen || !(ageDays >= 0 && ageDays <= RECENT_DAYS)) return;
    // Laisse l'accueil finir de s'afficher avant de mesurer les cibles.
    const id = window.setTimeout(begin, 600);
    return () => window.clearTimeout(id);
  }, [pathname, storageKey, accountCreatedAt, begin]);

  // Relance depuis le menu du compte : on revient d'abord sur l'accueil,
  // là où se trouvent les éléments présentés.
  useEffect(() => {
    function onStart() {
      if (pathname !== "/dashboard") {
        try {
          sessionStorage.setItem("madrasati:tour-pending", "1");
        } catch {
          /* ignoré */
        }
        router.push("/dashboard");
        return;
      }
      begin();
    }
    window.addEventListener(START_EVENT, onStart);
    return () => window.removeEventListener(START_EVENT, onStart);
  }, [pathname, router, begin]);

  // Arrivée sur l'accueil après une relance demandée ailleurs.
  useEffect(() => {
    if (pathname !== "/dashboard") return;
    let pending = false;
    try {
      pending = sessionStorage.getItem("madrasati:tour-pending") === "1";
      sessionStorage.removeItem("madrasati:tour-pending");
    } catch {
      /* ignoré */
    }
    if (!pending) return;
    const id = window.setTimeout(begin, 600);
    return () => window.clearTimeout(id);
  }, [pathname, begin]);

  const step = open ? steps[index] : undefined;

  // Mesure de la cible, recalculée au défilement et au redimensionnement.
  useLayoutEffect(() => {
    if (!open || !step) return;
    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      if (!step.target) return setRect(null);
      const el = findTarget(step.target);
      if (!el) return setRect(null);
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    if (step.target) {
      const el = findTarget(step.target);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    measure();
    // Le défilement doux prend un instant : on remesure à l'arrivée.
    const late = window.setTimeout(measure, 380);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.clearTimeout(late);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, step]);

  // Page figée pendant le guide.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const finish = useCallback(() => {
    try {
      localStorage.setItem(storageKey, "1");
    } catch {
      /* ignoré */
    }
    setOpen(false);
    setRect(null);
  }, [storageKey]);

  const isLast = index >= steps.length - 1;
  const next = useCallback(() => {
    if (isLast) finish();
    else setIndex((i) => i + 1);
  }, [isLast, finish]);
  const prevStep = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  // Clavier : Échap pour passer, flèches pour avancer.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") finish();
      else if (e.key === "ArrowRight" || e.key === "Enter") next();
      else if (e.key === "ArrowLeft") prevStep();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, finish, next, prevStep]);

  if (!mounted || !open || !step) return null;

  // ── Placement de la fiche ────────────────────────────────────────────
  const PAD = 6;
  const CARD_W = Math.min(340, viewport.w - 32);
  const spot = rect
    ? {
        top: rect.top - PAD,
        left: rect.left - PAD,
        width: rect.width + PAD * 2,
        height: rect.height + PAD * 2,
      }
    : null;

  let cardStyle: React.CSSProperties;
  if (!spot) {
    cardStyle = {
      top: "50%",
      left: "50%",
      width: CARD_W,
      transform: "translate(-50%, -50%)",
    };
  } else {
    // En dessous si la place le permet, sinon au-dessus.
    const below = spot.top + spot.height + 12;
    const spaceBelow = viewport.h - below;
    const centerX = spot.left + spot.width / 2;
    const left = Math.min(Math.max(16, centerX - CARD_W / 2), viewport.w - CARD_W - 16);
    cardStyle =
      spaceBelow > 220
        ? { top: below, left, width: CARD_W }
        : { bottom: viewport.h - spot.top + 12, left, width: CARD_W };
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[70]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-title"
      aria-describedby="tour-body"
    >
      {/* Le voile : sans cible, un fond plein ; avec cible, une découpe
          autour d'elle grâce à une ombre immense. Les clics ne passent pas :
          le parent lit, puis avance avec les boutons. */}
      {spot ? (
        <div
          aria-hidden
          className="pointer-events-none fixed rounded-xl ring-2 ring-white transition-all duration-300 ease-out"
          style={{
            top: spot.top,
            left: spot.left,
            width: spot.width,
            height: spot.height,
            boxShadow: "0 0 0 9999px rgba(28, 28, 26, 0.66)",
          }}
        />
      ) : (
        <div aria-hidden className="fixed inset-0 bg-[rgba(28,28,26,0.66)]" />
      )}

      <div
        key={index}
        className="fixed rounded-xl border border-trait bg-white p-4 shadow-pop animate-slide-up"
        style={cardStyle}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-texte-2 tabular-nums">
            {index + 1} / {steps.length}
          </p>
          {!isLast && (
            <button
              type="button"
              onClick={finish}
              className="text-xs font-medium text-texte-2 transition hover:text-encre"
            >
              {t("tour.skip")}
            </button>
          )}
        </div>

        <h2 id="tour-title" className="mt-2 text-[17px] font-semibold leading-tight text-encre">
          {t(step.title)}
        </h2>
        <p id="tour-body" className="mt-1.5 text-sm leading-relaxed text-texte">
          {t(step.body)}
        </p>

        {/* Points de progression : la marge rouge pour l'étape en cours. */}
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex min-w-0 gap-[3px]" aria-hidden>
            {steps.map((_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1 shrink-0 rounded-[1px] transition-all",
                  i === index ? "w-3 bg-marge" : i < index ? "w-1 bg-encre" : "w-1 bg-trait",
                )}
              />
            ))}
          </div>
          <div className="flex shrink-0 gap-2">
            {index > 0 && (
              <button type="button" onClick={prevStep} className="btn-ghost px-3 py-2">
                {t("tour.prev")}
              </button>
            )}
            <button type="button" onClick={next} className="btn-primary px-4 py-2" autoFocus>
              {isLast ? t("tour.finish") : t("tour.next")}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
