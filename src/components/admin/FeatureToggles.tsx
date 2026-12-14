"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import type { SchoolFeatures } from "@/types/database";
import { saveFeaturesAction } from "@/app/actions/admin-client";
import { PRESETS } from "@/lib/modules";

// Console super-admin : réservée à l'opérateur, en français.
const labels: Record<keyof SchoolFeatures, string> = {
  schedule: "Emploi du temps",
  homework: "Devoirs",
  grades: "Notes et bulletins",
  exams: "Examens",
  remedials: "Rattrapages",
  absences: "Absences et appel",
  canteen: "Cantine",
  photos: "Photos",
  announcements: "Annonces",
  messages: "Messages",
  payments: "Paiements",
  parentAccounts: "Comptes parents séparés",
  secondParent: "Deux comptes parents par élève",
};

/** Seul ce réglage demande une explication : ce n'est pas un module. */
const hints: Partial<Record<keyof SchoolFeatures, string>> = {
  parentAccounts:
    "Activé : un compte élève et un compte parent, distincts. Désactivé : un seul compte par élève, que la famille partage.",
  secondParent:
    "Permet d'émettre un second code parent, pour que le père et la mère aient chacun leur compte. Utile en cas de séparation. Désactivé par défaut.",
};

export function FeatureToggles({
  schoolId,
  initial,
}: {
  schoolId: string;
  initial: SchoolFeatures;
}) {
  const [features, setFeatures] = useState<SchoolFeatures>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  /** Un réglage absent vaut « allumé » (voir lib/modules.ts). */
  const isOn = (key: keyof SchoolFeatures) => features[key] !== false;

  function save(next: SchoolFeatures) {
    const previous = features;
    setFeatures(next);
    setError(null);
    startTransition(async () => {
      try {
        await saveFeaturesAction(schoolId, next);
      } catch (err: any) {
        setFeatures(previous);
        setError(err?.message ?? "Erreur");
      }
    });
  }

  function toggle(key: keyof SchoolFeatures) {
    save({ ...features, [key]: !isOn(key) });
  }

  /** Préréglage : coupe ou rallume d'un coup les modules scolaires. */
  function applyPreset(kind: "creche" | "ecole") {
    save({ ...features, ...PRESETS[kind] } as SchoolFeatures);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-texte-2">Préréglage :</span>
        <button
          type="button"
          onClick={() => applyPreset("creche")}
          disabled={pending}
          className="btn-ghost px-3 py-1.5 text-xs"
        >
          Crèche
        </button>
        <button
          type="button"
          onClick={() => applyPreset("ecole")}
          disabled={pending}
          className="btn-ghost px-3 py-1.5 text-xs"
        >
          École
        </button>
        <span className="text-xs text-texte-2">
          Crèche : sans devoirs, notes, examens ni rattrapages, et un seul compte par famille.
        </span>
      </div>
      <ul className="card divide-y divide-slate-100">
        {(Object.keys(labels) as (keyof SchoolFeatures)[]).map((key) => (
          <li key={key} className="flex items-start justify-between gap-4 p-4">
            <div className="min-w-0">
              <span className="text-sm font-medium text-slate-800">
                {labels[key]}
              </span>
              {hints[key] && (
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                  {hints[key]}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => toggle(key)}
              disabled={pending}
              /* `shrink-0` : l'explication sous le libellé ne doit pas
                 comprimer l'interrupteur. */
              aria-pressed={isOn(key)}
              className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition ${
                isOn(key) ? "bg-brand-600" : "bg-slate-200"
              } ${pending ? "opacity-50" : ""}`}
            >
              <span
                className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                  isOn(key) ? "left-[22px]" : "left-0.5"
                }`}
              />
            </button>
          </li>
        ))}
        {pending && (
          <li className="flex items-center justify-center gap-2 p-3 text-xs text-slate-400">
            <Loader2 className="h-3 w-3 animate-spin" /> Enregistrement…
          </li>
        )}
      </ul>
      {error && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
          <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          <span className="min-w-0 break-words">{error}</span>
        </div>
      )}
    </div>
  );
}
