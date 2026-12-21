export const CHANGE_EVENT = "madrasati:install-change";
export const DONE_KEY = "madrasati:installed";

/**
 * Posé en tête de page (app/layout) : le navigateur n'émet `beforeinstallprompt` qu'une fois,
 * souvent AVANT que React soit prêt. Sans ce relais, le bouton ne marcherait
 * qu'une fois sur deux.
 *
 * Fichier volontairement SANS "use client" : le serveur a besoin du texte.
 */
export const INSTALL_SCRIPT = `window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__mzInstall=e;try{localStorage.removeItem("${DONE_KEY}")}catch(_){}window.dispatchEvent(new Event("${CHANGE_EVENT}"))});window.addEventListener("appinstalled",function(){window.__mzInstall=null;try{localStorage.setItem("${DONE_KEY}","1")}catch(_){}window.dispatchEvent(new Event("${CHANGE_EVENT}"))});`;
