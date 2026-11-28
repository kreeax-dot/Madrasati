"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  UserPlus,
  Users,
} from "lucide-react";
import { createStudent } from "@/app/actions/director";
import { AvatarPicker } from "./AvatarPicker";
import { compressFormImage } from "@/lib/image";
import { useTranslation } from "@/lib/i18n/LanguageProvider";

type DebugError = {
  message: string;
  step: string;
  details?: Record<string, unknown>;
};

export function NewStudentForm({
  classes,
  existingStudents = [],
}: {
  classes: { id: string; name: string }[];
  /** Élèves déjà inscrits, pour rattacher un frère ou une sœur. */
  existingStudents?: { id: string; full_name: string }[];
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<DebugError | null>(null);
  const [result, setResult] = useState<{
    code: string;
    studentId: string;
    fullName: string;
    linkedTo?: { name: string; parentAlreadyLinked: boolean };
  } | null>(null);
  const [copied, setCopied] = useState(false);
  /**
   * Fratrie pré-sélectionnée pour la saisie suivante.
   *
   * C'est le cœur de l'enchaînement : après avoir créé un élève, « Ajouter
   * un frère ou une sœur » rouvre le formulaire en gardant le lien, pour
   * que le directeur n'ait pas à se souvenir de qui il vient d'inscrire.
   */
  const [siblingOf, setSiblingOf] = useState<{ id: string; name: string } | null>(
    null,
  );

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        await compressFormImage(fd, "avatar", { maxDimension: 512 });
        const res = await createStudent(fd);
        if (res.ok) {
          setResult({
            code: res.code,
            studentId: res.studentId,
            fullName: res.fullName,
            linkedTo: res.linkedTo,
          });
          (e.target as HTMLFormElement).reset();
        } else {
          // Server action returned structured error — surface fully.
          setError({
            message: res.error,
            step: res.step,
            details: res.details,
          });
        }
      } catch (err: any) {
        // Caught client-side throw (network etc.) — also surface fully.
        setError({
          message: err?.message ?? "Erreur inconnue",
          step: "client_catch",
          details: { stack: err?.stack },
        });
      }
    });
  }

  /**
   * Options du sélecteur de fratrie.
   *
   * `existingStudents` vient du serveur au chargement de la page : il ne
   * contient donc pas l'élève qu'on vient de créer. Sans cet ajout, le
   * bouton « Ajouter un frère ou une sœur de X » pré-sélectionnerait un
   * identifiant absent de la liste, et le lien serait silencieusement perdu.
   */
  const siblingOptions = siblingOf
    ? existingStudents.some((s) => s.id === siblingOf.id)
      ? existingStudents
      : [{ id: siblingOf.id, full_name: siblingOf.name }, ...existingStudents]
    : existingStudents;

  function copy() {
    if (!result) return;
    navigator.clipboard.writeText(result.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (result) {
    return (
      <div className="space-y-5">
        <div className="card p-5 text-center">
          <p className="text-xs font-medium uppercase tracking-wide text-emerald-600">
            {t("student.created")}
          </p>
          <p className="mt-2 text-sm text-slate-600">
            {t("student.giveCode")}
          </p>
          <div className="mt-4 rounded-2xl bg-slate-900 px-6 py-5 text-3xl font-bold tracking-[0.4em] text-white font-mono">
            {result.code}
          </div>
          <button
            type="button"
            onClick={copy}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? t("student.copied") : t("student.copyCode")}
          </button>
          <p className="mt-3 text-xs text-slate-400">
            {t("student.codeHint")}
          </p>
        </div>

        {result.linkedTo && (
          <div className="card border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <p className="font-semibold">
              Rattaché à la famille de {result.linkedTo.name}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed">
              {result.linkedTo.parentAlreadyLinked
                ? "Le compte parent existant voit déjà cet enfant. Aucun code parent à remettre."
                : "Dès que les parents activeront leur compte avec le code parent de la fratrie, les deux enfants y apparaîtront."}
            </p>
          </div>
        )}

        {/* L'enchaînement logique : on inscrit rarement un seul enfant d'une
            fratrie, et le directeur a la famille en face de lui. */}
        <button
          type="button"
          onClick={() => {
            setSiblingOf({ id: result.studentId, name: result.fullName });
            setResult(null);
          }}
          className="btn-ghost w-full"
        >
          <Users className="h-4 w-4" />
          Ajouter un frère ou une sœur de {result.fullName}
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setSiblingOf(null);
              setResult(null);
            }}
            className="btn-ghost"
          >
            {t("student.addAnother")}
          </button>
          <button
            type="button"
            onClick={() => router.push("/students")}
            className="btn-primary"
          >
            {t("student.seeList")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="card p-4">
        <p className="label">Photo de profil</p>
        <AvatarPicker name="avatar" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Prénom</label>
          <input name="first_name" required className="input" placeholder="Amina" />
        </div>
        <div>
          <label className="label">Nom</label>
          <input name="last_name" required className="input" placeholder="Benali" />
        </div>
      </div>
      <div>
        <label className="label">Date de naissance</label>
        <input name="date_of_birth" type="date" className="input" />
      </div>
      <div>
        <label className="label">Classe</label>
        <select name="class_id" className="input">
          <option value="">— Aucune classe —</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {siblingOptions.length > 0 && (
        <div>
          <label className="label">Frère ou sœur déjà inscrit·e</label>
          <select
            name="sibling_of"
            className="input"
            defaultValue={siblingOf?.id ?? ""}
          >
            <option value="">— Aucun —</option>
            {siblingOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Une famille n&apos;a qu&apos;un seul compte parent. En désignant la
            fratrie, cet élève y sera rattaché automatiquement — il garde son
            propre compte élève et son propre code.
          </p>
        </div>
      )}

      {error && <ErrorPanel error={error} />}

      <button type="submit" disabled={pending} className="btn-primary w-full disabled:opacity-60">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
        {t("student.create")}
      </button>
    </form>
  );
}

function ErrorPanel({ error }: { error: DebugError }) {
  return (
    <div className="space-y-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Erreur</p>
          <p className="mt-0.5 break-words font-mono text-xs">{error.message}</p>
        </div>
      </div>
      <details className="text-xs">
        <summary className="cursor-pointer font-medium text-red-700">
          Détails techniques (étape : {error.step})
        </summary>
        <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-white/60 p-2 font-mono text-[10px] leading-tight text-red-900">
          {JSON.stringify(error.details ?? {}, null, 2)}
        </pre>
      </details>
    </div>
  );
}
