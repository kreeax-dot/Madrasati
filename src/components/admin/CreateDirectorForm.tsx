"use client";

import { useRef, useState, useTransition } from "react";
import { Check, Copy, Loader2, UserPlus } from "lucide-react";
import { createDirector } from "@/app/actions/admin";

/**
 * Émission d'un code d'activation directeur.
 *
 * Il n'y a plus de champ mot de passe : le directeur choisira le sien à sa
 * première connexion. Ce formulaire ne crée donc pas un compte, il crée un
 * droit d'en créer un — ce que le texte dit explicitement, sans quoi
 * l'opérateur s'attend à voir apparaître un compte dans la liste.
 */
export function CreateDirectorForm({ schoolId }: { schoolId: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<{ code: string; email: string } | null>(
    null,
  );
  const [copied, setCopied] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIssued(null);
    const formData = new FormData(e.currentTarget);
    formData.set("school_id", schoolId);
    startTransition(async () => {
      const res = await createDirector(formData);
      if (!res.ok) return setError(res.error);
      setIssued({ code: res.code, email: res.email });
      setCopied(false);
      formRef.current?.reset();
    });
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="card space-y-3 p-4">
      <div>
        <label className="label">Nom complet</label>
        <input name="full_name" className="input" placeholder="Mme. Benali" />
      </div>
      <div>
        <label className="label">Email</label>
        <input
          name="email"
          type="email"
          required
          className="input"
          placeholder="direction@ecole.dz"
        />
        <p className="mt-1 text-xs text-slate-500">
          Vérifiez-la avec le directeur : c&apos;est cette adresse qui servira
          pour « mot de passe oublié ».
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {issued && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
            Code d&apos;activation — {issued.email}
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <code className="flex-1 rounded-lg bg-white px-2.5 py-1.5 text-center font-mono text-lg font-bold tracking-[0.2em] text-slate-900">
              {issued.code}
            </code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(issued.code);
                setCopied(true);
              }}
              className="btn-ghost shrink-0 px-2.5 py-1.5 text-xs"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copié" : "Copier"}
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-emerald-800">
            Remettez-le au directeur. Il se connecte sur l&apos;application,
            onglet « J&apos;ai un code », et choisit son mot de passe —
            personne d&apos;autre ne le connaîtra.
          </p>
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="btn-primary w-full disabled:opacity-60"
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <UserPlus className="h-4 w-4" />
        )}
        Générer un code directeur
      </button>
    </form>
  );
}
