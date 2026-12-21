"use client";

import { useEffect, useState } from "react";
import { CHANGE_EVENT, DONE_KEY } from "./install-script";

/**
 * Ajouter Madrasati à l'écran d'accueil (v64) : ce que CET appareil permet.
 *
 * - `installed` : l'app est ouverte depuis son icône, ou déjà installée.
 * - `prompt`    : Android, Chrome et Edge — un bouton suffit, le navigateur
 *                 demande lui-même la confirmation.
 * - `ios`       : Apple n'offre AUCUN moyen de le faire par un bouton ; il
 *                 faut passer par Partager → « Sur l'écran d'accueil ».
 * - `android`   : Android sans demande automatique (Firefox…) : le menu ⋮.
 * - `inapp`     : page ouverte DANS Facebook, Instagram… : impossible d'y
 *                 installer quoi que ce soit, il faut un vrai navigateur.
 * - `none`      : ordinateur sans installation possible : on ne propose rien.
 */
export type InstallMode = "loading" | "installed" | "prompt" | "ios" | "android" | "inapp" | "none";

type InstallPrompt = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
declare global {
  interface Window {
    __mzInstall?: InstallPrompt | null;
  }
}

const OPEN_EVENT = "madrasati:open-install";

export function isIos(): boolean {
  // Un iPad se présente comme un Mac : seul l'écran tactile le trahit.
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  );
}

function detect(): InstallMode {
  const ua = navigator.userAgent;
  if (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as any).standalone === true
  ) {
    try {
      localStorage.setItem(DONE_KEY, "1");
    } catch {}
    return "installed";
  }
  if (/FBAN|FBAV|FB_IAB|Instagram|Messenger|; wv\)/.test(ua)) return "inapp";
  if (isIos()) return "ios";
  if (window.__mzInstall) return "prompt";
  try {
    if (localStorage.getItem(DONE_KEY) === "1") return "installed";
  } catch {}
  return /Android/.test(ua) ? "android" : "none";
}

export function useInstallMode(): InstallMode {
  const [mode, setMode] = useState<InstallMode>("loading");
  useEffect(() => {
    const update = () => setMode(detect());
    update();
    window.addEventListener(CHANGE_EVENT, update);
    return () => window.removeEventListener(CHANGE_EVENT, update);
  }, []);
  return mode;
}

/** La demande du navigateur. Elle ne sert qu'une fois : on l'oublie après. */
async function askBrowser(): Promise<boolean> {
  const p = window.__mzInstall;
  if (!p) return false;
  window.__mzInstall = null;
  try {
    await p.prompt();
    await p.userChoice;
  } catch {
    return false;
  } finally {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
  return true;
}

/** Le bouton « Ajouter à l'accueil » : installe, ou ouvre le guide. */
export async function startInstall() {
  if (await askBrowser()) return;
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onOpenInstall(cb: () => void) {
  window.addEventListener(OPEN_EVENT, cb);
  return () => window.removeEventListener(OPEN_EVENT, cb);
}
