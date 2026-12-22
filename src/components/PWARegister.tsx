"use client";

import { useEffect } from "react";

/**
 * Registers the service worker and AGGRESSIVELY chases updates so users
 * never get stuck on a stale build.
 *
 *   1. Register /sw.js with updateViaCache: "none" — bypasses HTTP
 *      cache when the browser checks for SW script updates.
 *   2. Kick an immediate update check on mount.
 *   3. Whenever the tab becomes visible again, check again.
 *   4. Whenever a waiting SW exists, send SKIP_WAITING.
 *   5. When the controller actually changes (= new SW took over), do
 *      a hard cache-busting reload.
 *   6. Also reload on a MADRASATI_RELOAD message broadcast by the SW
 *      after it nukes the old caches on activate.
 *
 * À la toute première visite, l'installation du service worker déclenche les
 * mêmes signaux qu'une mise à jour : on les ignore une fois, il n'y a rien à
 * recharger. Et le `?_v=…` d'un rechargement est retiré de l'adresse aussitôt.
 */
export function PWARegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    // Après l'initialisation du routeur de Next (d'où le setTimeout), sinon il
    // remet l'adresse d'origine.
    const cleanTimer = window.setTimeout(() => {
      const u = new URL(window.location.href);
      if (!u.searchParams.has("_v")) return;
      u.searchParams.delete("_v");
      window.history.replaceState(null, "", u.pathname + u.search + u.hash);
    }, 0);

    register();
    return () => window.clearTimeout(cleanTimer);
  }, []);

  return null;
}

function register() {
  if (!("serviceWorker" in navigator)) return;
  if (process.env.NODE_ENV !== "production") return;

  let reloaded = false;
  const hardReload = () => {
    if (reloaded) return;
    reloaded = true;
    try {
      const u = new URL(window.location.href);
      u.searchParams.set("_v", String(Date.now()));
      window.location.replace(u.toString());
    } catch {
      window.location.reload();
    }
  };

  const setup = async () => {
    try {
      const before = await navigator.serviceWorker.getRegistration("/");
      const firstInstall =
        !navigator.serviceWorker.controller && !before?.active;
      let skipController = firstInstall;
      let skipMessage = firstInstall;

      const reg = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      });

      reg.update().catch(() => undefined);

      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          reg.update().catch(() => undefined);
        }
      });

      if (reg.waiting && navigator.serviceWorker.controller) {
        reg.waiting.postMessage("SKIP_WAITING");
      }

      reg.addEventListener("updatefound", () => {
        const next = reg.installing;
        if (!next) return;
        next.addEventListener("statechange", () => {
          if (
            next.state === "installed" &&
            navigator.serviceWorker.controller
          ) {
            next.postMessage("SKIP_WAITING");
          }
        });
      });

      navigator.serviceWorker.addEventListener(
        "controllerchange",
        () => {
          if (skipController) {
            skipController = false;
            return;
          }
          hardReload();
        },
      );

      navigator.serviceWorker.addEventListener("message", (event) => {
        if (event.data && event.data.type === "MADRASATI_RELOAD") {
          if (skipMessage) {
            skipMessage = false;
            return;
          }
          hardReload();
        }
      });
    } catch {
      /* SW registration failures are non-critical */
    }
  };

  if (document.readyState === "complete") setup();
  else window.addEventListener("load", setup, { once: true });
}
