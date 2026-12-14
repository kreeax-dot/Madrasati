import type { DictionaryKey } from "./dictionary";

/**
 * Traduit les erreurs de connexion pour la personne qui les lit.
 *
 * Supabase répond en anglais technique (« Invalid login credentials »), et
 * nos actions serveur en français. Un parent qui se trompe de mot de passe
 * doit lire une phrase claire, dans SA langue — jamais un message de
 * développeur. On reconnaît les messages connus ; tout le reste devient un
 * message générique (le texte brut part dans la console, pour nous).
 */
const PATTERNS: [RegExp, DictionaryKey][] = [
  [/invalid login credentials|identifiants invalides/i, "auth.err.invalidCredentials"],
  [/email not confirmed/i, "auth.err.emailNotConfirmed"],
  [/rate limit|too many|security purposes|seconds/i, "auth.err.tooMany"],
  [/already (been )?registered|already exists/i, "auth.err.alreadyRegistered"],
  [/should be different/i, "auth.err.samePassword"],
  [/password should be|caractères minimum|trop court|at least \d+ char/i, "auth.err.passwordShort"],
  [/deux mots de passe/i, "auth.err.passwordMismatch"],
  [/failed to fetch|network|fetch failed/i, "auth.err.network"],
  [/token has expired|otp.*(expired|invalid)|expired or is invalid/i, "auth.err.otpInvalid"],
  [/code expiré/i, "auth.err.codeExpired"],
  [/code déjà utilisé/i, "auth.err.codeUsed"],
  [/code ambigu/i, "auth.err.codeAmbiguous"],
  [/code invalide/i, "auth.err.codeInvalid"],
  [/code requis/i, "auth.err.codeRequired"],
  [/école introuvable/i, "auth.err.schoolNotFound"],
  [/école est désactivée/i, "app.schoolDisabled"],
  [/session expirée|session.*missing|auth session/i, "auth.err.sessionExpired"],
  [/email et code requis|email requis/i, "auth.err.emailRequired"],
  [/email invalide|invalid email|validate email/i, "auth.err.emailInvalid"],
  [/connexion échouée/i, "auth.err.invalidCredentials"],
];

export function authErrorKey(raw: string | null | undefined): DictionaryKey {
  const msg = String(raw ?? "");
  for (const [re, key] of PATTERNS) if (re.test(msg)) return key;
  return "auth.err.generic";
}
