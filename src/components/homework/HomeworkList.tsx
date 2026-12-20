"use client";

import { localeTag } from "@/lib/i18n/locales";
import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import type { DictionaryKey } from "@/lib/i18n/dictionary";
import { SubjectLabel } from "@/components/ui/SubjectDot";
import { cn } from "@/lib/utils";

export type HomeworkItem = {
  id: string;
  subject: string;
  title: string;
  description: string | null;
  due_date: string;
  className?: string | null;
};

type Group = "past" | "today" | "tomorrow" | "later";
const GROUP_KEYS: Record<Group, DictionaryKey> = {
  past: "homework.group.past",
  today: "homework.group.today",
  tomorrow: "homework.group.tomorrow",
  later: "homework.group.later",
};

/** `YYYY-MM-DD` + n jours, sans passer par l'UTC. */
function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const x = new Date(y, m - 1, d + n, 12);
  const p = (v: number) => String(v).padStart(2, "0");
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
}

/**
 * Les devoirs vus par un élève ou un parent : rangés par échéance, avec une
 * case à cocher.
 *
 * Une liste triée par date oblige à lire chaque date pour savoir ce qui
 * presse. Les groupes « Pour demain », « Plus tard » répondent directement
 * à la question qu'on se pose le soir.
 *
 * LA CASE À COCHER EST PERSONNELLE ET LOCALE. Elle est rangée dans le
 * navigateur, pas en base : c'est un pense-bête de l'élève, pas un rendu de
 * travail que l'école consulterait. L'enregistrer côté serveur en ferait une
 * information scolaire — ce qu'elle n'est pas — et toucherait au fonctionnement
 * de l'application.
 */
export function HomeworkList({
  items,
  todayIso,
  ownerId,
}: {
  items: HomeworkItem[];
  /** Date du jour, calculée côté serveur pour que l'hydratation concorde. */
  todayIso: string;
  /** Sépare les cases cochées de deux comptes sur un même téléphone. */
  ownerId: string;
}) {
  const { t, locale } = useTranslation();
  const storageKey = `madrasati:hw-done:${ownerId}`;
  const [done, setDone] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<"todo" | "done">("todo");
  // Devoirs qu'on vient de cocher : ils restent une demi-seconde à leur place,
  // case cochée et titre barré, avant de glisser vers « Faits ». Sans ça la
  // carte disparaissait d'un coup, sans que rien ne dise que ça avait marché.
  const [leaving, setLeaving] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setDone(new Set(JSON.parse(raw) as string[]));
    } catch {
      /* stockage indisponible : on reste sans cases cochées */
    }
  }, [storageKey]);

  function toggle(id: string) {
    if (!done.has(id)) {
      setLeaving((p) => new Set(p).add(id));
      setTimeout(
        () =>
          setLeaving((p) => {
            const n = new Set(p);
            n.delete(id);
            return n;
          }),
        750,
      );
    }
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        // On ne garde que les devoirs encore affichés : la liste ne grossit
        // pas indéfiniment au fil de l'année.
        const alive = new Set(items.map((i) => i.id));
        localStorage.setItem(
          storageKey,
          JSON.stringify(Array.from(next).filter((x) => alive.has(x))),
        );
      } catch {
        /* ignoré */
      }
      return next;
    });
  }

  const tomorrow = addDays(todayIso, 1);
  const groupOf = (due: string): Group =>
    due < todayIso
      ? "past"
      : due === todayIso
        ? "today"
        : due === tomorrow
          ? "tomorrow"
          : "later";

  const todo = items.filter((i) => !done.has(i.id) || leaving.has(i.id));
  const finished = items.filter((i) => done.has(i.id) && !leaving.has(i.id));
  const todoCount = items.filter((i) => !done.has(i.id)).length;

  const groups = useMemo(() => {
    const order: Group[] = ["past", "today", "tomorrow", "later"];
    const map = new Map<Group, HomeworkItem[]>();
    for (const it of [...todo].sort((a, b) => a.due_date.localeCompare(b.due_date))) {
      const g = groupOf(it.due_date);
      map.set(g, [...(map.get(g) ?? []), it]);
    }
    return order.filter((g) => map.has(g)).map((g) => ({ g, list: map.get(g)! }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todo.map((i) => i.id).join(","), todayIso]);

  const dateLabel = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d, 12)
      .toLocaleDateString(localeTag(locale), {
        weekday: "short",
        day: "numeric",
        month: "short",
        numberingSystem: "latn",
      } as Intl.DateTimeFormatOptions)
      .replace(/^./, (c) => c.toUpperCase());
  };

  // Fonction de rendu, pas un composant : un composant déclaré ici serait
  // recréé à chaque rendu et React démonterait toute la liste à chaque clic.
  const renderCard = (it: HomeworkItem, urgent?: boolean, showDate = true) => {
    const checked = done.has(it.id);
    return (
      <li
        key={it.id}
        className={cn("card flex items-start gap-3 px-3.5 py-3", leaving.has(it.id) && "hw-leaving")}
      >
        <button
          type="button"
          onClick={() => toggle(it.id)}
          aria-pressed={checked}
          aria-label={t(checked ? "homework.markUndone" : "homework.markDone")}
          className={cn(
            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition",
            checked
              ? "hw-pop border-encre bg-encre text-white"
              : "border-slate-300 bg-white hover:border-encre",
          )}
        >
          {checked && <Check className="h-3.5 w-3.5" strokeWidth={2.4} />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <SubjectLabel subject={it.subject} suffix={it.className} />
            {showDate && (
              <span
                className={cn(
                  "shrink-0 text-[11px] tabular-nums",
                  urgent ? "font-semibold text-marge" : "text-texte-2",
                )}
              >
                {dateLabel(it.due_date)}
              </span>
            )}
          </div>
          <p
            className={cn(
              "mt-1 text-[15px] font-semibold leading-snug text-texte",
              checked && "text-texte-2 line-through decoration-slate-300",
            )}
          >
            {it.title}
          </p>
          {it.description && (
            <p className="mt-0.5 text-xs leading-relaxed text-texte-2">
              {it.description}
            </p>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-4">
      {/* Onglets : « À faire · 6 » / « Faits ». */}
      <div className="flex gap-5 border-b border-trait text-sm">
        {(["todo", "done"] as const).map((k) => {
          const active = tab === k;
          const n = k === "todo" ? todoCount : finished.length + leaving.size;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={cn(
                "-mb-px border-b-2 pb-2 transition",
                active
                  ? "border-encre font-semibold text-encre"
                  : "border-transparent text-texte-2 hover:text-encre",
              )}
            >
              {t(k === "todo" ? "homework.toDo" : "homework.doneTab")}
              {k === "todo" && <span className="tabular-nums"> · {n}</span>}
            </button>
          );
        })}
      </div>

      {tab === "todo" ? (
        items.length === 0 ? (
          <div className="card px-4 py-10 text-center text-sm text-texte-2">
            {t("homework.empty")}
          </div>
        ) : groups.length === 0 ? (
          <div className="card px-4 py-10 text-center text-sm text-texte-2">
            {t("homework.allDone")}
          </div>
        ) : (
          groups.map(({ g, list }) => {
            return (
              <section key={g} className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="section-heading">{t(GROUP_KEYS[g])}</h2>
                  {(g === "today" || g === "tomorrow") && (
                    <span className="badge-red">{dateLabel(list[0].due_date)}</span>
                  )}
                </div>
                <ul className="space-y-2">
                  {/* Pour aujourd'hui / demain, la date est dans l'en-tête du
                      groupe : la répéter sur chaque carte serait du bruit. */}
                  {list.map((it) =>
                    renderCard(it, g === "past", g !== "today" && g !== "tomorrow"),
                  )}
                </ul>
              </section>
            );
          })
        )
      ) : finished.length === 0 ? (
        <div className="card px-4 py-10 text-center text-sm text-texte-2">
          {t("homework.noneDone")}
        </div>
      ) : (
        <ul className="space-y-2">
          {finished.map((it) => renderCard(it))}
        </ul>
      )}
    </div>
  );
}
