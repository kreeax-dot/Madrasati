import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ClipboardList,
  GraduationCap,
  Repeat,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { formatCurrency, formatDate } from "@/lib/utils";
import { StudentQuickActions } from "@/components/director/StudentQuickActions";
import { StudentAvatarEditor } from "@/components/director/StudentAvatarEditor";
import { StudentDangerZone } from "@/components/director/StudentDangerZone";
import { ParentAccessCard } from "@/components/director/ParentAccessCard";
import { st, getServerLocale } from "@/lib/i18n/server";
import { getCurrentSchool } from "@/lib/school";

export default async function StudentDetailPage({
  params,
}: {
  params: { id: string };
}) {
  await requireRole(["director"]);

  // Deux comptes ou un seul : le choix appartient à l'école (migration v17).
  // Une crèche n'a pas d'élève avec un téléphone — proposer un code parent
  // en plus du code élève n'y aurait aucun sens.
  const currentSchool = await getCurrentSchool();
  const separateParentAccounts =
    (currentSchool?.features as any)?.parentAccounts !== false;
  // Décoché par défaut : seules les écoles qui le demandent ouvrent un
  // second compte parent (parents séparés).
  const allowSecondParent =
    (currentSchool?.features as any)?.secondParent === true;
  const supabase = createClient();

  // is_active is selected best-effort — column may not exist yet if
  // migration_v11.sql hasn't been applied. Treat missing/true as enabled.
  let studentRow: any = null;
  {
    const withFlag = await supabase
      .from("students")
      .select(
        "id, full_name, class_id, date_of_birth, avatar_url, parent_id, is_active",
      )
      .eq("id", params.id)
      .maybeSingle();
    if (withFlag.error && (withFlag.error as any).code === "PGRST204") {
      const fallback = await supabase
        .from("students")
        .select("id, full_name, class_id, date_of_birth, avatar_url, parent_id")
        .eq("id", params.id)
        .maybeSingle();
      studentRow = fallback.data;
    } else {
      studentRow = withFlag.data;
    }
  }
  if (!studentRow) notFound();
  const student = studentRow;

  let className: string | null = null;
  if ((student as any).class_id) {
    const { data: cls } = await supabase
      .from("classes")
      .select("name")
      .eq("id", (student as any).class_id)
      .maybeSingle();
    className = (cls as any)?.name ?? null;
  }
  (student as any).classes = className ? { name: className } : null;

  // Look up the profile linked to this student (if the family has used the
  // signup code). Surfaces the email + a tiny "compte créé" indicator on
  // the director's detail page.
  let linkedProfile: { email: string; full_name: string } | null = null;
  {
    const { data: prof } = await supabase
      .from("profiles")
      .select("email, full_name")
      .eq("student_id", params.id)
      .maybeSingle();
    if (prof) {
      linkedProfile = {
        email: (prof as any).email,
        full_name: (prof as any).full_name,
      };
    }
  }

  /**
   * Tous les parents rattachés.
   *
   * On lit `student_parents` (v18), qui porte le père ET la mère ; lire
   * `students.parent_id` n'en montrerait qu'un, et le directeur croirait
   * qu'il manque un accès. Repli sur `parent_id` tant que la v18 n'est pas
   * appliquée.
   */
  let parentIds: string[] = [];
  {
    const { data: links, error } = await supabase
      .from("student_parents")
      .select("parent_id")
      .eq("student_id", params.id);
    if (!error) {
      parentIds = (links ?? []).map((l: any) => l.parent_id as string);
    } else if ((student as any).parent_id) {
      parentIds = [(student as any).parent_id as string];
    }
  }

  let parentProfiles: { full_name: string; email: string }[] = [];
  if (parentIds.length > 0) {
    const { data: pp } = await supabase
      .from("profiles")
      .select("full_name, email")
      .in("id", parentIds);
    parentProfiles = ((pp as any[]) ?? []).map((x) => ({
      full_name: x.full_name,
      email: x.email,
    }));
  }

  let pendingParentCode: string | null = null;
  {
    const { data: pc } = await supabase
      .from("parent_codes")
      .select("code")
      .eq("student_id", params.id)
      .is("used_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    pendingParentCode = (pc as any)?.code ?? null;
  }

  const [
    { data: payments },
    { data: absences },
    { data: code },
    { data: remedials },
  ] = await Promise.all([
    supabase
      .from("payments")
      .select("id, amount, status, due_date, description")
      .eq("student_id", params.id)
      .order("due_date", { ascending: false }),
    supabase
      .from("absences")
      .select("id, date, reason, justified")
      .eq("student_id", params.id)
      .order("date", { ascending: false }),
    supabase
      .from("student_codes")
      .select("code, used_at")
      .eq("student_id", params.id)
      .is("used_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("remedials")
      .select("id, session_date, duration_minutes, reason")
      .eq("student_id", params.id)
      .order("session_date", { ascending: false }),
  ]);

  return (
    <div className="space-y-5">
      <Link
        href="/students"
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-soft border border-slate-100 text-slate-600"
      >
        <ArrowLeft className="h-5 w-5" />
      </Link>

      <header className="space-y-3">
        <StudentAvatarEditor
          studentId={student.id}
          fullName={student.full_name}
          avatarUrl={(student as any).avatar_url ?? null}
        />
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            {st("role.student")}
          </p>
          <h1 className="truncate font-display text-[22px] font-extrabold leading-tight text-encre">
            {student.full_name}
          </h1>
          <p className="text-xs text-slate-500">
            {(student as any).classes?.name ?? st("student.noClassShort")}
            {student.date_of_birth ? ` · ${formatDate(student.date_of_birth, getServerLocale())}` : ""}
          </p>
        </div>
      </header>

      {linkedProfile && (
        <div className="card flex items-center gap-3 border-emerald-200 bg-emerald-50 p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
            >
              <path d="M4 4h16v16H4z" />
              <path d="m4 7 8 6 8-6" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
              {st("student.linkedAccount")}
            </p>
            <p className="truncate text-sm font-medium text-emerald-900">
              {linkedProfile.email}
            </p>
          </div>
        </div>
      )}

      {/* Le bulletin se consulte depuis la fiche : c'est là que le
          directeur se trouve quand un parent le lui demande. */}
      <Link
        href={`/students/${student.id}/bulletin`}
        className="card flex items-center gap-3 p-4 transition active:scale-[0.99]"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-seyes text-encre">
          <GraduationCap className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">
            {st("page.grades.bulletin")}
          </p>
          <p className="text-xs text-slate-500">
            Notes du trimestre, moyennes et appréciation — imprimable.
          </p>
        </div>
      </Link>

      <StudentQuickActions
        studentId={student.id}
        currentCode={code?.code ?? null}
      />

      {separateParentAccounts && (
        <ParentAccessCard
          studentId={student.id}
          parents={parentProfiles}
          existingCode={pendingParentCode}
          allowSecond={allowSecondParent}
        />
      )}

      <section>
        <div className="mb-2 flex items-center gap-2">
          <Wallet className="h-4 w-4 text-slate-400" />
          <h2 className="text-sm font-semibold text-slate-700">
            {st("page.payments.title")}
          </h2>
        </div>
        {(payments ?? []).length === 0 ? (
          <div className="card px-4 py-6 text-center text-sm text-slate-400">
            {st("page.payments.empty")}
          </div>
        ) : (
          <ul className="card divide-y divide-slate-100">
            {payments!.map((p) => (
              <li key={p.id} className="flex items-center justify-between p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {p.description}
                  </p>
                  <p className="text-xs text-slate-500">
                    Échéance {formatDate(p.due_date, getServerLocale())}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">{formatCurrency(p.amount)}</p>
                  <StatusBadge status={p.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-slate-400" />
          <h2 className="text-sm font-semibold text-slate-700">
            {st("page.absences.title")}
          </h2>
        </div>
        {(absences ?? []).length === 0 ? (
          <div className="card px-4 py-6 text-center text-sm text-slate-400">
            {st("student.absencesEmpty")}
          </div>
        ) : (
          <ul className="card divide-y divide-slate-100">
            {absences!.map((a) => (
              <li key={a.id} className="flex items-center justify-between p-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {formatDate(a.date, getServerLocale())}
                  </p>
                  <p className="text-xs text-slate-500">
                    {a.reason ?? st("page.absences.noReason")}
                  </p>
                </div>
                {a.justified ? (
                  <span className="badge-green">
                    {st("page.absences.justified")}
                  </span>
                ) : (
                  <span className="badge-amber">
                    {st("page.absences.unjustified")}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-center gap-2">
          <Repeat className="h-4 w-4 text-slate-400" />
          <h2 className="text-sm font-semibold text-slate-700">
            {st("page.remedials.title")}
          </h2>
        </div>
        {(remedials ?? []).length === 0 ? (
          <div className="card px-4 py-6 text-center text-sm text-slate-400">
            {st("student.remedialsEmpty")}
          </div>
        ) : (
          <ul className="card divide-y divide-slate-100">
            {remedials!.map((r) => (
              <li key={r.id} className="flex items-center justify-between p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {r.reason ?? "Rattrapage"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDate(r.session_date, getServerLocale())}
                  </p>
                </div>
                <span className="badge-blue shrink-0">
                  {formatDuration(r.duration_minutes)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <StudentDangerZone
        studentId={student.id}
        studentName={student.full_name}
        isActive={student.is_active === false ? false : true}
      />
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === "paid")
    return (
      <span className="badge-green">{st("page.payments.status.paid")}</span>
    );
  if (status === "overdue")
    return (
      <span className="badge-red">{st("page.payments.status.overdue")}</span>
    );
  return (
    <span className="badge-amber">{st("page.payments.status.pending")}</span>
  );
}

function formatDuration(minutes: number) {
  if (minutes >= 60) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m === 0 ? `${h}h` : `${h}h${m.toString().padStart(2, "0")}`;
  }
  return `${minutes} min`;
}
