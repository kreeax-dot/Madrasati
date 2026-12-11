"use client";

import { Logo } from "@/components/brand/Logo";
import { LOCALES, LOCALE_LABELS } from "@/lib/i18n/locales";
import type { DictionaryKey } from "@/lib/i18n/dictionary";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  KeyRound,
  Loader2,
  LogIn,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { lookupCode, redeemCode } from "@/app/actions/redeem";

import {
  requestPasswordResetOtp,
  verifyPasswordResetOtp,
  setNewPasswordAfterReset,
} from "@/app/actions/password-reset";

type Mode = "login" | "code" | "forgot";
/**
 * L'onglet « J'ai un code » couvre maintenant DEUX parcours, élève et parent,
 * parce qu'un parent et un élève reçoivent un code de la même forme : c'est la
 * table où il est trouvé qui tranche. On résout donc le code d'abord ("code"),
 * puis on affiche le bon formulaire ("form"), puis l'OTP ("otp").
 *
 * Ça évite un troisième onglet sur un écran déjà étroit, et ça confirme au
 * parent le nom de son enfant AVANT qu'il ne crée un compte — ce qui attrape
 * immédiatement un code remis à la mauvaise famille.
 */
type SignupStep = "code" | "form";
type CodeKind = "student" | "parent" | "director" | "teacher";
type ForgotStep = "email" | "otp" | "password" | "done";

const ERROR_MESSAGES: Record<string, DictionaryKey> = {
  no_profile: "auth.errNoProfile",
  no_school: "auth.errNoSchool",
};

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}

function LoginInner() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();
  const [mode, setMode] = useState<Mode>("login");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Code signup: code → form → OTP.
  const [signupStep, setSignupStep] = useState<SignupStep>("code");
  const [codeKind, setCodeKind] = useState<CodeKind>("student");
  const [codeSchoolName, setCodeSchoolName] = useState("");
  // Pour un code directeur l'adresse est déjà connue : elle a été saisie par
  // l'opérateur et c'est elle qui servira pour « mot de passe oublié ».
  const [codeEmailLocked, setCodeEmailLocked] = useState(false);
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [codeStudentName, setCodeStudentName] = useState("");
  const [parentName, setParentName] = useState("");
  const [otpToken, setOtpToken] = useState("");
  const [otpEmail, setOtpEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendOk, setResendOk] = useState(false);

  // Forgot password 3-step flow.
  const [forgotStep, setForgotStep] = useState<ForgotStep>("email");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotToken, setForgotToken] = useState("");
  const [forgotNewPassword, setForgotNewPassword] = useState("");

  // Surface server-side errors that arrived via ?e=…
  useEffect(() => {
    const e = searchParams.get("e");
    if (e && ERROR_MESSAGES[e]) setError(t(ERROR_MESSAGES[e]));
  }, [searchParams]);

  /**
   * After a successful sign-in, we need to know the user's role to send them
   * to the right home — super_admin → /adash, everyone else → /dashboard.
   * Querying the profile here avoids the brief "/dashboard then redirect"
   * flicker for super_admin.
   */
  async function postLoginRedirect(userId: string) {
    const { data } = await supabase
      .from("profiles")
      .select("role, school_id")
      .eq("id", userId)
      .maybeSingle();

    if (!data) {
      // Session created but no profile — abnormal. Sign out and surface error.
      await supabase.auth.signOut();
      setError(ERROR_MESSAGES.no_profile);
      return;
    }

    if (data.role === "super_admin") {
      router.replace("/adash");
    } else if (!data.school_id) {
      // Will hit the "Compte non activé" screen in the (app) layout.
      router.replace("/dashboard");
    } else {
      router.replace("/dashboard");
    }
    router.refresh();
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error || !data.user) {
      setLoading(false);
      setError(error?.message ?? "Identifiants invalides");
      return;
    }
    await postLoginRedirect(data.user.id);
    setLoading(false);
  }

  /** Étape 1 : à qui appartient ce code ? Ne consomme rien. */
  async function handleResolveCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const result = await lookupCode(code);
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setCodeKind(result.kind);
    setCodeStudentName(result.label);
    setCodeSchoolName(result.schoolName);
    if (result.email) {
      setEmail(result.email);
      setCodeEmailLocked(true);
    } else {
      setCodeEmailLocked(false);
    }
    setSignupStep("form");
  }

  /**
   * Étape 2 : le compte naît ici, avec le mot de passe que la personne vient
   * de choisir. Pas d'OTP : le code remis par l'école est déjà la preuve
   * d'autorisation, et un aller-retour par email ne ferait qu'ajouter un
   * écran et un point de panne.
   */
  async function handleCodeSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== passwordConfirm) {
      setError("Les deux mots de passe diffèrent.");
      return;
    }

    setLoading(true);
    const fd = new FormData();
    fd.set("code", code);
    fd.set("email", email);
    fd.set("password", password);
    fd.set("password_confirm", passwordConfirm);
    if (codeKind === "parent") fd.set("full_name", parentName);

    const result = await redeemCode(fd);
    if (!result.ok) {
      setLoading(false);
      setError(result.error);
      return;
    }

    const signin = await supabase.auth.signInWithPassword({
      email: result.email,
      password,
    });
    if (signin.error || !signin.data.user) {
      setLoading(false);
      setError(signin.error?.message ?? "Connexion échouée");
      return;
    }
    await postLoginRedirect(signin.data.user.id);
    setLoading(false);
  }

  // ─── FORGOT PASSWORD ──────────────────────────────────────────────────
  async function handleForgotRequest(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await requestPasswordResetOtp(forgotEmail);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setForgotToken("");
    setForgotStep("otp");
  }

  async function handleForgotVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await verifyPasswordResetOtp(forgotEmail, forgotToken);
    setLoading(false);
    if (!res.ok) {
      // Surface raw Supabase message inline so we can diagnose persistent
      // "expired" errors. The user-facing message stays first.
      const debug = res.rawMessage
        ? ` — [${res.supabaseCode ?? "?"}] ${res.rawMessage}`
        : "";
      setError(res.error + debug);
      return;
    }
    setForgotNewPassword("");
    setForgotStep("password");
  }

  async function handleForgotSet(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await setNewPasswordAfterReset(forgotNewPassword);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setForgotStep("done");
    // User is already signed in from the OTP verification. Redirect.
    setTimeout(() => {
      router.replace("/dashboard");
      router.refresh();
    }, 800);
  }

  function resetForgot() {
    setMode("login");
    setForgotStep("email");
    setForgotEmail("");
    setForgotToken("");
    setForgotNewPassword("");
    setError(null);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pt-6 pb-8 safe-top safe-bottom">
      {/* Le choix de la langue, dès le premier écran : un parent qui ne lit
          pas le français doit pouvoir avancer sans aide. Chaque option est
          écrite dans SA langue, pour être reconnue sans savoir lire l'autre. */}
      <LoginLanguageSwitch />

      {/* La page de cahier : lignes Séyès et marge rouge. C'est l'un des
          rares endroits où la charte autorise le papier ligné. */}
      <section className="paper-ruled mt-6 rounded-xl border border-trait pb-6 pe-6 ps-14 pt-7 animate-slide-up">
        <Logo size={44} />
        <h1 className="mt-6 text-[26px] font-semibold leading-tight text-encre">
          {t("auth.welcome")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-texte">
          {t("auth.heroTagline")}
        </p>
        <p className="mt-3 inline-flex rounded bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-encre">
          {t("auth.heroChip")}
        </p>
      </section>

      {mode !== "forgot" && (
        <div className="mt-6 grid grid-cols-2 gap-1 rounded-md border border-trait bg-white p-1 text-sm font-medium">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 rounded py-2 transition ${
              mode === "login"
                ? "bg-encre text-white"
                : "text-texte-2"
            }`}
          >
            <LogIn className="h-4 w-4" /> {t("auth.tabLogin")}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("code");
              // Toujours repartir de la saisie du code : sinon, revenir sur
              // l'onglet après un essai raté réaffiche un formulaire déjà
              // typé élève ou parent.
              setSignupStep("code");
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 rounded py-2 transition ${
              mode === "code"
                ? "bg-encre text-white"
                : "text-texte-2"
            }`}
          >
            <KeyRound className="h-4 w-4" /> {t("auth.tabCode")}
          </button>
        </div>
      )}

      {mode === "login" ? (
        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <div>
            <label className="label">{t("common.email")}</label>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input"
              placeholder={t("auth.emailPlaceholder")}
            />
          </div>
          <div>
            <label className="label">{t("common.password")}</label>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input"
              placeholder="••••••••"
            />
          </div>
          {error && <ErrorBox>{error}</ErrorBox>}
          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("auth.signin")}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("forgot");
              setForgotEmail(email);
              setForgotStep("email");
              setError(null);
            }}
            className="block w-full text-center text-xs font-medium text-brand-700 underline-offset-2 hover:underline"
          >
            {t("auth.forgotPassword")}
          </button>
        </form>
      ) : mode === "forgot" ? (
        <ForgotPasswordSection
          step={forgotStep}
          email={forgotEmail}
          setEmail={setForgotEmail}
          token={forgotToken}
          setToken={setForgotToken}
          newPassword={forgotNewPassword}
          setNewPassword={setForgotNewPassword}
          loading={loading}
          error={error}
          onRequest={handleForgotRequest}
          onVerify={handleForgotVerify}
          onSet={handleForgotSet}
          onBackToLogin={resetForgot}
        />
      ) : signupStep === "code" ? (
        <form onSubmit={handleResolveCode} className="mt-6 space-y-4">
          <div>
            <label className="label">{t("parent.haveCode")}</label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="input tracking-[0.3em] font-mono uppercase"
              placeholder="ABC1234"
              maxLength={10}
              autoFocus
            />
            <p className="mt-1 text-xs text-slate-500">
              {t("auth.studentCodeHint")}
            </p>
          </div>
          {error && <ErrorBox>{error}</ErrorBox>}
          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("parent.continueCode")}
          </button>
        </form>
      ) : (
        <form onSubmit={handleCodeSignup} className="mt-6 space-y-4">
          <div className="rounded-2xl bg-brand-50 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">
              {codeKind === "parent"
                ? t("parent.childConfirm")
                : codeKind === "director"
                  ? t("auth.directorConfirm")
                  : codeKind === "teacher"
                    ? t("auth.teacherConfirm")
                  : t("parent.studentConfirm")}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-brand-900">
              {codeStudentName}
            </p>
            {codeSchoolName && (
              <p className="text-xs text-brand-800/80">
                {t("auth.codeSchool")} : {codeSchoolName}
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                setSignupStep("code");
                setCodeEmailLocked(false);
                setError(null);
              }}
              className="mt-1 text-[11px] font-medium text-brand-700 underline-offset-2 hover:underline"
            >
              {t("common.back")}
            </button>
          </div>

          {codeKind === "parent" && (
            <div>
              <label className="label">{t("parent.yourName")}</label>
              <input
                type="text"
                required
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                className="input"
                maxLength={80}
              />
            </div>
          )}

          <div>
            <label className="label">{t("common.email")}</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input disabled:bg-slate-100 disabled:text-slate-500"
              placeholder={t("auth.emailPlaceholder")}
              /* Code directeur : l'adresse vient de l'école, la changer ici
                 ferait diverger le compte du code émis. */
              disabled={codeEmailLocked}
            />
          </div>

          <div>
            <label className="label">{t("auth.choosePassword")}</label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input"
              placeholder={t("auth.passwordMin8")}
            />
          </div>

          <div>
            <label className="label">{t("auth.passwordConfirm")}</label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              className="input"
            />
          </div>

          {error && <ErrorBox>{error}</ErrorBox>}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("auth.createAccount")}
          </button>
          <p className="text-center text-[11px] leading-relaxed text-slate-500">
            {t("auth.firstLoginHint")}
          </p>
        </form>
      )}
    </main>
  );
}

function ErrorBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

function ForgotPasswordSection({
  step,
  email,
  setEmail,
  token,
  setToken,
  newPassword,
  setNewPassword,
  loading,
  error,
  onRequest,
  onVerify,
  onSet,
  onBackToLogin,
}: {
  step: ForgotStep;
  email: string;
  setEmail: (v: string) => void;
  token: string;
  setToken: (v: string) => void;
  newPassword: string;
  setNewPassword: (v: string) => void;
  loading: boolean;
  error: string | null;
  onRequest: (e: React.FormEvent) => void;
  onVerify: (e: React.FormEvent) => void;
  onSet: (e: React.FormEvent) => void;
  onBackToLogin: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="mt-6 space-y-4">
      <div className="rounded-2xl bg-brand-50 p-4 text-sm text-brand-900">
        <p className="font-semibold">Réinitialisation du mot de passe</p>
        <p className="mt-1 text-xs">
          {step === "email" &&
            "Entrez l'email de votre compte. Nous vous enverrons un code à 6 chiffres valable 1 heure."}
          {step === "otp" &&
            "Entrez le code à 6 chiffres reçu par email pour confirmer votre identité."}
          {step === "password" && "Choisissez votre nouveau mot de passe."}
          {step === "done" && "Mot de passe modifié. Redirection…"}
        </p>
        {step === "otp" && (
          <p className="mt-2 text-[10px] text-brand-800/70">
            Vous recevez un lien au lieu d&apos;un code ? Le template
            <span className="font-mono"> « Reset Password » </span>de Supabase
            doit utiliser
            <span className="font-mono"> {"{{ .Token }}"}</span>.
          </p>
        )}
      </div>

      {step === "email" && (
        <form onSubmit={onRequest} className="space-y-3">
          <div>
            <label className="label">{t("common.email")}</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input"
              placeholder={t("auth.emailPlaceholder")}
            />
          </div>
          {error && <ErrorBox>{error}</ErrorBox>}
          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Envoyer le code
          </button>
        </form>
      )}

      {step === "otp" && (
        <form onSubmit={onVerify} className="space-y-3">
          <div>
            <label className="label">Code reçu</label>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              value={token}
              onChange={(e) =>
                setToken(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className="input text-center tracking-[0.5em] font-mono text-lg"
              placeholder="123456"
              maxLength={6}
            />
          </div>
          {error && <ErrorBox>{error}</ErrorBox>}
          <button
            type="submit"
            disabled={loading || token.length < 6}
            className="btn-primary w-full disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Vérifier
          </button>
        </form>
      )}

      {step === "password" && (
        <form onSubmit={onSet} className="space-y-3">
          <div>
            <label className="label">Nouveau mot de passe</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="input"
              placeholder={t("auth.passwordMin")}
            />
          </div>
          {error && <ErrorBox>{error}</ErrorBox>}
          <button
            type="submit"
            disabled={loading || newPassword.length < 6}
            className="btn-primary w-full disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Définir le mot de passe
          </button>
        </form>
      )}

      {step === "done" && (
        <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          Mot de passe modifié. Vous êtes connecté.
        </div>
      )}

      <button
        type="button"
        onClick={onBackToLogin}
        className="block w-full text-center text-xs font-medium text-slate-600 underline-offset-2 hover:underline"
      >
        {t("auth.backToLogin")}
      </button>
    </div>
  );
}

function LoginLanguageSwitch() {
  const { locale, setLocale } = useTranslation();
  // L'école n'est pas encore connue : les trois langues sont proposées. Une
  // fois connecté, seules celles de l'école restent (voir LocaleGuard).
  const options = LOCALES.map((value) => ({ value, label: LOCALE_LABELS[value] }));
  return (
    <div className="flex justify-end">
      <div
        role="group"
        aria-label="Langue · اللغة"
        className="inline-flex overflow-hidden rounded-md border border-trait bg-white text-sm font-medium"
      >
        {options.map((o, i) => {
          const active = locale === o.value;
          return (
            <button
              key={o.value}
              type="button"
              lang={o.value}
              aria-pressed={active}
              onClick={() => setLocale(o.value)}
              className={`px-3 py-1.5 transition ${i > 0 ? "border-s border-trait" : ""} ${
                active ? "bg-encre text-white" : "text-texte-2 hover:text-encre"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
