"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Share } from "lucide-react";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { removePushSubscription, savePushSubscription } from "@/app/actions/push";

/**
 * Activer les notifications sur le téléphone (v55), sur l'accueil.
 *
 * - Pas encore activées → une carte qui explique pourquoi AVANT la demande
 *   du téléphone (une demande sèche se fait refuser, et un refus est
 *   définitif pour le site).
 * - iPhone hors écran d'accueil → la marche à suivre : Apple n'autorise les
 *   notifications qu'aux applications ajoutées à l'écran d'accueil.
 * - Activées → une ligne discrète avec « Désactiver ».
 * - Refusées ou non prises en charge → rien : on n'insiste pas.
 *
 * « Plus tard » masque la carte 14 jours sur ce téléphone.
 */
type State = "loading" | "hidden" | "ask" | "ios" | "on" | "denied";

const LATER_KEY = "madrasati:push-later";
const LATER_MS = 14 * 24 * 3600 * 1000;

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing) return existing;
  // En production, PWARegister l'a déjà installé ; sinon on l'installe ici.
  if (process.env.NODE_ENV !== "production") return null;
  return navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

export function PushOptIn() {
  const { t, locale } = useTranslation();
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!publicKey) return setState("hidden");
        const ua = navigator.userAgent;
        const ios = /iPhone|iPad|iPod/.test(ua);
        const standalone =
          window.matchMedia("(display-mode: standalone)").matches ||
          (navigator as any).standalone === true;
        const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
        const later = Number(localStorage.getItem(LATER_KEY) ?? 0);
        const snoozed = Date.now() - later < LATER_MS;

        if (ios && !standalone) return alive && setState(snoozed ? "hidden" : "ios");
        if (!supported) return alive && setState("hidden");
        if (Notification.permission === "denied") return alive && setState("denied");

        const reg = await registration();
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        if (!alive) return;
        if (sub && Notification.permission === "granted") {
          setState("on");
          // Rafraîchit l'abonnement côté serveur (langue, dernière visite).
          const j = sub.toJSON() as any;
          savePushSubscription({ endpoint: sub.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth, locale, userAgent: ua }).catch(() => {});
        } else {
          setState(snoozed ? "hidden" : "ask");
        }
      } catch {
        if (alive) setState("hidden");
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function enable() {
    setBusy(true);
    setError(false);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "ask");
        return;
      }
      const reg = await registration();
      if (!reg || !publicKey) throw new Error("no-sw");
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey) as unknown as BufferSource,
        }));
      const j = sub.toJSON() as any;
      const res = await savePushSubscription({
        endpoint: sub.endpoint,
        p256dh: j.keys?.p256dh,
        auth: j.keys?.auth,
        locale,
        userAgent: navigator.userAgent,
      });
      if (!res.ok) throw new Error(res.error);
      setState("on");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await registration();
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      localStorage.setItem(LATER_KEY, String(Date.now()));
      setState("hidden");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  function later() {
    localStorage.setItem(LATER_KEY, String(Date.now()));
    setState("hidden");
  }

  if (state === "loading" || state === "hidden" || state === "denied") return null;

  if (state === "on") {
    return (
      <p className="flex items-center justify-between gap-3 text-xs text-texte-2">
        <span className="flex items-center gap-1.5">
          <Bell className="h-3.5 w-3.5 text-[#2E9E5B]" strokeWidth={2} />
          {t("push.enabled")}
        </span>
        <button type="button" onClick={disable} disabled={busy} className="font-semibold text-bleu disabled:opacity-50">
          {t("push.disable")}
        </button>
      </p>
    );
  }

  return (
    <section className="card relative overflow-hidden p-4" style={{ boxShadow: "0 2px 0 var(--trait)" }}>
      <div className="flex items-start gap-3">
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg"
          style={{ color: "#2747D9", backgroundColor: "color-mix(in srgb, #2747D9 12%, white)" }}
        >
          {state === "ios" ? <Share className="h-5 w-5" strokeWidth={1.8} /> : <Bell className="h-5 w-5" strokeWidth={1.8} />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[17px] font-extrabold leading-tight text-encre">{t("push.title")}</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-texte-2">
            {state === "ios" ? t("push.iosInstall") : t("push.body")}
          </p>
          {error && <p className="mt-2 text-xs font-semibold text-marge">{t("push.error")}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {state === "ask" && (
              <button type="button" onClick={enable} disabled={busy} className="btn-primary px-3.5 py-2">
                <Bell className="h-4 w-4" strokeWidth={2} />
                {t("push.enable")}
              </button>
            )}
            <button type="button" onClick={later} className="btn-ghost px-3.5 py-2">
              <BellOff className="h-4 w-4" strokeWidth={1.8} />
              {t("push.later")}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
