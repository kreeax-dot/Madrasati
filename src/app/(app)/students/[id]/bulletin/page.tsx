import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { getCurrentSchool } from "@/lib/school";
import { currentTerm, type Grade } from "@/lib/grades";
import { GradeReport } from "@/components/grades/GradeReport";
import { PrintButton } from "@/components/payments/PrintButton";
import { TermTabs } from "@/components/grades/TermTabs";

/**
 * Bulletin trimestriel imprimable.
 *
 * Même feuille que le reçu de paiement : `print-sheet` sort en A5 et
 * `no-print` efface la navigation. Une école a besoin d'un document à
 * remettre et à archiver — un écran ne remplace pas un bulletin signé.
 *
 * La lecture passe par le client utilisateur : la RLS décide qui voit ce
 * bulletin. Un parent accède à celui de son enfant, le directeur à ceux de
 * son école, personne d'autre.
 */
export default async function BulletinPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams?: { term?: string };
}) {
  await requireRole(["director", "parent", "student"]);
  const supabase = createClient();

  const term = [1, 2, 3].includes(Number(searchParams?.term))
    ? Number(searchParams?.term)
    : currentTerm();

  const [{ data: student }, school] = await Promise.all([
    supabase
      .from("students")
      .select("id, full_name, class_name, date_of_birth")
      .eq("id", params.id)
      .maybeSingle(),
    getCurrentSchool(),
  ]);

  if (!student) notFound();

  const { data: gradesRaw } = await supabase
    .from("grades")
    .select("id, student_id, subject, term, score, coefficient, kind, graded_on")
    .eq("student_id", params.id)
    .eq("term", term);
  const grades = (gradesRaw as Grade[] | null) ?? [];

  const s = student as any;
  const termLabel = `${term}${term === 1 ? "er" : "e"} trimestre`;

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between gap-3">
        <Link
          href={`/students/${params.id}`}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-100 bg-white text-slate-600 shadow-soft"
          aria-label="Retour"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <PrintButton label="Imprimer le bulletin" />
      </div>

      <div className="no-print">
        <TermTabs term={term} basePath={`/students/${params.id}/bulletin`} />
      </div>

      <article className="print-sheet card space-y-5 p-6">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="min-w-0">
            <p className="text-base font-bold text-slate-900">
              {school?.name ?? "—"}
            </p>
            {school?.address && (
              <p className="text-xs text-slate-500">{school.address}</p>
            )}
            {((school as any)?.nif || (school as any)?.rc) && (
              <p className="mt-1 font-mono text-[10px] uppercase tracking-wide text-slate-400">
                {(school as any)?.nif && `NIF ${(school as any).nif}`}
                {(school as any)?.nif && (school as any)?.rc && " · "}
                {(school as any)?.rc && `RC ${(school as any).rc}`}
              </p>
            )}
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              Bulletin
            </p>
            <p className="text-sm font-bold text-slate-900">{termLabel}</p>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-3">
          <Field label="Élève" value={s.full_name} />
          <Field label="Classe" value={s.class_name ?? "—"} />
          <Field
            label="Né·e le"
            value={
              s.date_of_birth
                ? new Date(s.date_of_birth).toLocaleDateString("fr-FR")
                : "—"
            }
          />
          <Field
            label="Édité le"
            value={new Date().toLocaleDateString("fr-FR")}
          />
        </section>

        <GradeReport grades={grades} compact />

        <section className="grid grid-cols-2 gap-6 pt-6">
          <Signature label="Le directeur" />
          <Signature label="Le parent" />
        </section>
      </article>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className="truncate text-sm font-medium text-slate-900">{value}</p>
    </div>
  );
}

function Signature({ label }: { label: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <div className="mt-8 border-t border-dashed border-slate-300" />
    </div>
  );
}
