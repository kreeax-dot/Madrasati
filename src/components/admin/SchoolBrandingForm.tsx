"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Loader2 } from "lucide-react";
import { adminSetSchoolBranding } from "@/app/actions/console";
import type { SchoolSocials } from "@/lib/school-branding";
import { SchoolMark } from "@/components/school/SchoolMark";

/**
 * Console : le logo et les réseaux d'une école. Ils apparaissent dans
 * l'application de cette école — logo en haut à gauche, réseaux au toucher
 * du logo et en bas de l'accueil.
 */
export function SchoolBrandingForm({
  schoolId,
  logoUrl,
  socials,
}: {
  schoolId: string;
  logoUrl: string | null;
  socials: SchoolSocials;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function submit(fd: FormData) {
    setError(null);
    setSaved(false);
    start(async () => {
      const res = await adminSetSchoolBranding(fd);
      if (!res.ok) return setError(res.error);
      setSaved(true);
      router.refresh();
    });
  }

  const fields: { key: keyof SchoolSocials; label: string; placeholder: string }[] = [
    { key: "facebook", label: "Facebook", placeholder: "facebook.com/mon.ecole" },
    { key: "instagram", label: "Instagram", placeholder: "instagram.com/mon.ecole" },
    { key: "tiktok", label: "TikTok", placeholder: "tiktok.com/@mon.ecole" },
    { key: "website", label: "Site web", placeholder: "mon-ecole.dz" },
  ];

  return (
    <form action={submit} className="card space-y-4 p-4">
      <input type="hidden" name="school_id" value={schoolId} />

      <div className="flex items-center gap-4">
        <SchoolMark logoUrl={logoUrl} size={56} />
        <div className="min-w-0 flex-1 space-y-1.5">
          <label className="label" htmlFor={`logo-${schoolId}`}>Logo de l&apos;école</label>
          <input
            id={`logo-${schoolId}`}
            name="logo"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="block w-full text-sm text-texte-2 file:me-3 file:rounded-md file:border file:border-trait file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-medium"
          />
          {logoUrl && (
            <label className="flex items-center gap-2 text-xs text-texte-2">
              <input type="checkbox" name="remove_logo" value="1" />
              Retirer le logo (remettre celui de Madrasati)
            </label>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.key}>
            <label className="label" htmlFor={`${f.key}-${schoolId}`}>{f.label}</label>
            <input
              id={`${f.key}-${schoolId}`}
              name={f.key}
              defaultValue={socials[f.key] ?? ""}
              placeholder={f.placeholder}
              className="input"
              inputMode="url"
            />
          </div>
        ))}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-md bg-marge-bg px-3 py-2 text-xs text-marge">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="btn-primary px-4 py-2">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          Enregistrer
        </button>
        {saved && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <Check className="h-3.5 w-3.5" /> Enregistré.
          </span>
        )}
      </div>
    </form>
  );
}
