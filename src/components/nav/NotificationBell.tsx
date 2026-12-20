"use client";

import { timeAgo } from "@/lib/time-ago";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { Bell, Check, Inbox, Loader2, Trash2, X } from "lucide-react";
import { features } from "@/lib/features";
import { markAllNotificationsRead } from "@/app/actions/director";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import type { NotifItem } from "@/lib/notifications";

const STORAGE_PREFIX = "madrasati:notif:lastSeen:";
const READ_PREFIX = "madrasati:notif:read:";
const OPENED_PREFIX = "madrasati:notif:opened:";
const HIDDEN_PREFIX = "madrasati:notif:hidden:";
const UNREAD_PREFIX = "madrasati:notif:unread:";

/*
 * v57 — la cloche suit enfin ce qu'on a vu.
 *
 * - Le CHIFFRE rouge compte les nouveautés arrivées depuis la dernière
 *   ouverture du panneau : ouvrir le panneau le remet à zéro.
 * - Dans la liste, chaque notification est « non lue » (point bleu, texte
 *   gras) jusqu'à ce qu'on la touche, ou qu'on appuie sur ✓, ou sur « Tout
 *   marquer comme lu ». Les lues restent visibles, en gris : on peut y
 *   revenir.
 * - Tout est rangé sur le téléphone (localStorage), par compte. Les
 *   messages, eux, sont aussi marqués lus en base.
 */


export function NotificationBell({
  items,
  userId,
}: {
  items: NotifItem[];
  userId: string;
}) {
  const { t, locale } = useTranslation();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [lastOpened, setLastOpened] = useState<string>("");
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  // Remises en non lu à la main : elles comptent dans le chiffre de la
  // cloche même si elles sont plus anciennes que la dernière ouverture.
  const [forcedUnread, setForcedUnread] = useState<Set<string>>(new Set());
  const storageKey = STORAGE_PREFIX + userId;
  const readKey = READ_PREFIX + userId;
  const openedKey = OPENED_PREFIX + userId;
  const hiddenKey = HIDDEN_PREFIX + userId;
  const unreadKey = UNREAD_PREFIX + userId;

  useEffect(() => {
    setMounted(true);
    try {
      setLastOpened(localStorage.getItem(openedKey) ?? "");
      const read = new Set<string>(JSON.parse(localStorage.getItem(readKey) ?? "[]") as string[]);
      // Ancien « tout marquer comme lu » (date limite, avant v60) : on le
      // convertit en notifications lues, une par une, pour pouvoir en
      // remettre une en non lu.
      const legacy = localStorage.getItem(storageKey);
      if (legacy) {
        items.forEach((n) => {
          if (n.timestamp <= legacy) read.add(n.id);
        });
        localStorage.removeItem(storageKey);
        localStorage.setItem(readKey, JSON.stringify(Array.from(read).slice(-300)));
      }
      setReadIds(read);
      setHiddenIds(new Set(JSON.parse(localStorage.getItem(hiddenKey) ?? "[]") as string[]));
      setForcedUnread(new Set(JSON.parse(localStorage.getItem(unreadKey) ?? "[]") as string[]));
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey, readKey, openedKey, hiddenKey, unreadKey]);

  const persistRead = useCallback(
    (next: Set<string>) => {
      setReadIds(next);
      try {
        // On ne garde que les identifiants encore présents dans le fil.
        const keep = Array.from(next).filter((id) => items.some((i) => i.id === id));
        localStorage.setItem(readKey, JSON.stringify(keep.slice(-300)));
      } catch {
        /* ignore */
      }
    },
    [items, readKey],
  );

  const isRead = useCallback((n: NotifItem) => readIds.has(n.id), [readIds]);
  // Les notifications supprimées de la liste disparaissent pour de bon (sur
  // ce téléphone).
  const visibleItems = useMemo(() => items.filter((n) => !hiddenIds.has(n.id)), [items, hiddenIds]);
  const unreadCount = useMemo(
    () => visibleItems.filter((n) => !isRead(n)).length,
    [visibleItems, isRead],
  );
  // Le chiffre de la cloche : les non-lues arrivées depuis la dernière
  // ouverture du panneau.
  const badge = useMemo(
    () =>
      visibleItems.filter(
        (n) => !isRead(n) && (forcedUnread.has(n.id) || !lastOpened || n.timestamp > lastOpened),
      ).length,
    [visibleItems, isRead, lastOpened, forcedUnread],
  );

  const openPanel = useCallback(() => {
    setOpen(true);
    const now = new Date().toISOString();
    setLastOpened(now);
    try {
      localStorage.setItem(openedKey, now);
    } catch {
      /* ignore */
    }
  }, [openedKey]);

  const persistForced = useCallback(
    (next: Set<string>) => {
      setForcedUnread(next);
      try {
        const keep = Array.from(next).filter((x) => items.some((i) => i.id === x));
        localStorage.setItem(unreadKey, JSON.stringify(keep.slice(-300)));
      } catch {
        /* ignore */
      }
    },
    [items, unreadKey],
  );

  const markOne = useCallback(
    (id: string) => {
      if (forcedUnread.has(id)) {
        const f = new Set(forcedUnread);
        f.delete(id);
        persistForced(f);
      }
      if (readIds.has(id)) return;
      const next = new Set(readIds);
      next.add(id);
      persistRead(next);
    },
    [readIds, persistRead, forcedUnread, persistForced],
  );

  const markUnread = useCallback(
    (id: string) => {
      const next = new Set(readIds);
      next.delete(id);
      persistRead(next);
      persistForced(new Set(forcedUnread).add(id));
    },
    [readIds, persistRead, forcedUnread, persistForced],
  );

  const hideOne = useCallback(
    (id: string) => {
      const next = new Set(hiddenIds);
      next.add(id);
      setHiddenIds(next);
      try {
        const keep = Array.from(next).filter((x) => items.some((i) => i.id === x));
        localStorage.setItem(hiddenKey, JSON.stringify(keep.slice(-300)));
      } catch {
        /* ignore */
      }
    },
    [hiddenIds, items, hiddenKey],
  );

  const [pendingMark, startMark] = useTransition();

  // Closing the panel does NOT mark anything as read. Only the explicit
  // "Tout marquer comme lu" footer button (markAllRead) advances
  // lastSeen, which permanently hides everything older than that moment.
  const closePanel = useCallback(() => {
    setOpen(false);
  }, []);

  // "Mark all as read" — permanently dismisses everything older than NOW
  // from the panel (no reappearing), AND clears the unread `read_at` flag
  // on every received message in DB.
  const markAllRead = useCallback(() => {
    persistRead(new Set([...Array.from(readIds), ...items.map((i) => i.id)]));
    persistForced(new Set());
    startMark(async () => {
      try {
        await markAllNotificationsRead();
      } catch {
        /* non bloquant : l'état local est déjà à jour */
      }
    });
  }, [items, readIds, persistRead, persistForced]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePanel();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, closePanel]);

  // Render the portal contents (backdrop + panel). Mounted via React portal
  // so the panel lives DIRECTLY under document.body — escaping any sticky /
  // transformed / filtered ancestor that could create a containing block
  // and push the panel off-screen.
  const panel = open ? (
    <div className="madrasati-notif-root">
      {/* Backdrop */}
      <button
        type="button"
        onClick={closePanel}
        aria-label="Fermer les notifications"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          zIndex: 99998,
          background: "rgba(15, 23, 42, 0.45)",
          backdropFilter: "blur(4px)",
          WebkitBackdropFilter: "blur(4px)",
          border: 0,
          padding: 0,
          margin: 0,
          cursor: "default",
        }}
      />

      {/* Panel — explicit inline styles so no Tailwind class collision
          can re-introduce off-screen positioning. */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Notifications"
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "fixed",
          bottom: 0,
          left: "50%",
          transform: "translateX(-50%)",
          width: "100%",
          maxWidth: "28rem",
          maxHeight: "min(85dvh, 85vh)",
          zIndex: 99999,
          display: "flex",
          flexDirection: "column",
          background: "white",
          borderTopLeftRadius: "1.5rem",
          borderTopRightRadius: "1.5rem",
          boxShadow: "0 -8px 32px rgba(15, 23, 42, 0.15)",
          overflow: "hidden",
        }}
        className="animate-slide-up"
      >
        <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-slate-200" />

        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t("notif.recentActivity")}
            </p>
            <p className="text-base font-bold text-slate-900">
              {t("notif.title")}
              {unreadCount > 0 && (
                <span className="ms-1.5 text-xs font-semibold text-bleu">
                  · {unreadCount} {t("notif.new").toLowerCase()}
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={closePanel}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 active:scale-[0.96]"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className="overflow-y-auto overscroll-contain"
          style={{ flex: "1 1 auto", minHeight: 0 }}
        >
          {visibleItems.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-5 py-12 text-slate-400">
              <Inbox className="h-7 w-7" />
              <p className="text-sm">{t("notif.empty")}</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {visibleItems.map((n) => {
                const f = features[n.feature];
                const Icon = f.icon;
                const read = isRead(n);
                return (
                  <li key={n.id} className={read ? "relative opacity-60" : "relative"}>
                    <a
                      href={n.href}
                      onClick={() => {
                        markOne(n.id);
                        setOpen(false);
                      }}
                      className="flex w-full items-start gap-3 py-3.5 pe-24 ps-5 text-start active:bg-slate-50"
                    >
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                        style={{ color: f.color, backgroundColor: `color-mix(in srgb, ${f.color} 13%, white)` }}
                      >
                        <Icon className="h-4 w-4" strokeWidth={1.8} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className={`truncate text-sm text-slate-900 ${read ? "font-medium" : "font-bold"}`}>
                            {n.title}
                          </p>
                          <span className="shrink-0 text-[11px] text-slate-400">
                            {timeAgo(n.timestamp, locale)}
                          </span>
                        </div>
                        {n.body && (
                          <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                            {n.body}
                          </p>
                        )}
                      </div>
                    </a>
                    <div className="absolute end-4 top-3.5 flex gap-1.5">
                      {/* Lu / non lu : le même bouton bascule dans les deux sens. */}
                      <button
                        type="button"
                        onClick={() => (read ? markUnread(n.id) : markOne(n.id))}
                        className="grid h-8 w-8 place-items-center rounded-lg border-[1.5px] border-trait bg-white active:translate-y-px"
                        aria-label={t(read ? "notif.markUnread" : "notif.markRead")}
                        title={t(read ? "notif.markUnread" : "notif.markRead")}
                      >
                        {read ? (
                          <Check className="h-4 w-4 text-slate-400" strokeWidth={2} />
                        ) : (
                          <span className="h-2 w-2 rounded-[2px] bg-bleu" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => hideOne(n.id)}
                        className="grid h-8 w-8 place-items-center rounded-lg border-[1.5px] border-trait bg-white text-slate-400 hover:text-marge active:translate-y-px"
                        aria-label={t("notif.remove")}
                        title={t("notif.remove")}
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.8} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {unreadCount > 0 && (
          <div
            className="shrink-0 border-t border-slate-100 bg-white px-5 py-3"
            style={{
              paddingBottom: `calc(env(safe-area-inset-bottom) + 0.75rem)`,
            }}
          >
            <button
              type="button"
              onClick={markAllRead}
              disabled={pendingMark}
              className="btn-primary w-full"
            >
              {pendingMark && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("notif.markAllRead")}
            </button>
          </div>
        )}
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={openPanel}
        data-tour="bell"
        className="relative flex h-9 w-9 items-center justify-center rounded-md border border-trait bg-white text-encre active:bg-slate-50"
        aria-label={t("notif.title")}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Bell className="h-[18px] w-[18px]" strokeWidth={1.6} />
        {badge > 0 && (
          <span className="absolute -top-1.5 -end-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-[3px] bg-marge px-1 text-[10px] font-semibold text-white">
            {badge > 9 ? "9+" : badge}
          </span>
        )}
      </button>

      {mounted && panel && createPortal(panel, document.body)}
    </>
  );
}
