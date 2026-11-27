"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/**
 * Portail de connexion de la console super-admin.
 *
 * Volontairement séparé de `/login` : l'opérateur ne partage pas d'écran avec
 * les directeurs, les parents et les élèves. Aucun lien ne pointe vers cette
 * page depuis le reste du site, et le layout de la console la marque
 * `noindex`.
 *
 * À noter : un compte non super-admin qui s'authentifie ici est immédiatement
 * déconnecté. Sans cela, la session resterait ouverte côté navigateur après
 * le refus, ce qui est exactement le genre de détail qui crée des sessions
 * fantômes.
 */
export default function ConsoleLoginPage() {
  const router = useRouter();
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);

    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (authError || !data.user) {
      setPending(false);
      setError("Identifiants invalides.");
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .maybeSingle();

    if (profile?.role !== "super_admin") {
      await supabase.auth.signOut();
      setPending(false);
      // Message identique à l'échec d'authentification : on n'indique pas à un
      // visiteur que son compte existe mais n'est pas habilité.
      setError("Identifiants invalides.");
      return;
    }

    router.replace("/adash");
    router.refresh();
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-900 px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-brand-400">
              Madrasati
            </p>
            <h1 className="text-lg font-semibold text-white">Console</h1>
          </div>
        </div>

        <form
          onSubmit={onSubmit}
          className="space-y-4 rounded-2xl bg-white p-6 shadow-xl"
        >
          <div>
            <label className="label" htmlFor="console-email">
              Email
            </label>
            <input
              id="console-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input"
            />
          </div>

          <div>
            <label className="label" htmlFor="console-password">
              Mot de passe
            </label>
            <input
              id="console-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <button type="submit" disabled={pending} className="btn-primary w-full">
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            Se connecter
          </button>
        </form>
      </div>
    </main>
  );
}
