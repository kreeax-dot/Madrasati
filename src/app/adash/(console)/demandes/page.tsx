import { Mail, MapPin, Phone } from "lucide-react";
import { requireSuperAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { DemoStatusButtons } from "@/components/adash/DemoStatusButtons";

const KIND: Record<string, string> = {
  creche: "Crèche / préscolaire",
  primaire: "École primaire",
  cem: "CEM / collège",
  lycee: "Lycée",
  multi: "Plusieurs niveaux",
};

/**
 * Console : les demandes de démonstration du site public (migration v25).
 * Les nouvelles d'abord, puis les autres par date.
 */
export default async function DemoRequestsPage() {
  await requireSuperAdmin();
  const { data, error } = await createAdminClient()
    .from("demo_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(300);

  const missing = error?.code === "PGRST205" || /demo_requests/.test(error?.message ?? "");
  const rows = ((data as any[]) ?? []).sort(
    (a, b) => Number(a.status !== "new") - Number(b.status !== "new"),
  );
  const fresh = rows.filter((r) => r.status === "new").length;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-texte-2">Site public</p>
        <h1 className="mt-1 text-[26px] font-semibold text-encre">Demandes de démo</h1>
        <p className="mt-1 text-sm text-texte-2">
          {rows.length} demande{rows.length > 1 ? "s" : ""} · {fresh} nouvelle{fresh > 1 ? "s" : ""}
        </p>
      </div>

      {missing ? (
        <div className="card border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Table absente : appliquez <code>supabase/migration_v25.sql</code> dans Supabase.
        </div>
      ) : rows.length === 0 ? (
        <div className="card px-4 py-10 text-center text-sm text-texte-2">
          Aucune demande pour le moment.
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id} className={`card p-4 ${r.status === "new" ? "border-encre/40" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-texte">
                    {r.school_name}
                    {r.school_kind && (
                      <span className="ms-2 badge-neutral">{KIND[r.school_kind] ?? r.school_kind}</span>
                    )}
                    {r.status === "new" && <span className="ms-2 badge-red">Nouvelle</span>}
                  </p>
                  <p className="mt-0.5 text-sm text-texte-2">
                    {r.contact_name}
                    {r.role ? ` · ${r.role}` : ""}
                    {r.students ? ` · ${r.students} élèves` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-texte-2">
                  {new Date(r.created_at).toLocaleString("fr-FR", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Africa/Algiers",
                  })}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
                {r.email && (
                  <a href={`mailto:${r.email}`} className="inline-flex items-center gap-1.5 text-bleu hover:underline">
                    <Mail className="h-3.5 w-3.5" /> {r.email}
                  </a>
                )}
                {r.phone && (
                  <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1.5 text-bleu hover:underline">
                    <Phone className="h-3.5 w-3.5" /> {r.phone}
                  </a>
                )}
                {r.city && (
                  <span className="inline-flex items-center gap-1.5 text-texte-2">
                    <MapPin className="h-3.5 w-3.5" /> {r.city}
                  </span>
                )}
              </div>

              {r.message && (
                <p className="mt-3 whitespace-pre-wrap rounded-md bg-slate-50 px-3 py-2 text-sm text-texte">
                  {r.message}
                </p>
              )}

              <div className="mt-3">
                <DemoStatusButtons id={r.id} status={r.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
