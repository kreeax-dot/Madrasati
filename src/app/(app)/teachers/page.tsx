import Link from "next/link";
import { ChevronRight, UserCheck } from "lucide-react";
import { TopBar } from "@/components/nav/TopBar";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceRoleKey } from "@/lib/supabase/admin";
import { st } from "@/lib/i18n/server";
import { CreateTeacherForm } from "@/components/teacher/CreateTeacherForm";

export default async function TeachersPage() {
  const { profile } = await requireRole(["director"]);
  const schoolId = profile.school_id!;
  // La RLS ne laisse pas un directeur lire les codes : clé de service, et
  // filtre par école à chaque requête.
  const db = hasServiceRoleKey() ? createAdminClient() : createClient();

  const [linksRes, assignRes, codesRes, classesRes] = await Promise.all([
    db.from("teacher_schools").select("teacher_id").eq("school_id", schoolId),
    db
      .from("teacher_assignments")
      .select("teacher_id, class_id, subject")
      .eq("school_id", schoolId),
    db
      .from("teacher_codes")
      .select("id, code, full_name, email")
      .eq("school_id", schoolId)
      .is("used_at", null)
      .order("created_at", { ascending: false }),
    db.from("classes").select("id, name").eq("school_id", schoolId),
  ]);

  const header = (
    <TopBar
      subtitle={st("teacher.subtitle")}
      title={st("nav.teachers")}
      icon={<UserCheck className="h-5 w-5" />}
      accent="from-teal-500 to-teal-700"
    />
  );

  if (linksRes.error?.message?.toLowerCase().includes("could not find the table")) {
    return (
      <div className="space-y-5">
        {header}
        <div className="card border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {st("teacher.notInstalled")}
        </div>
      </div>
    );
  }

  const ids = ((linksRes.data as any[]) ?? []).map((l) => l.teacher_id);
  const { data: teachers } = ids.length
    ? await db
        .from("profiles")
        .select("id, full_name, email")
        .in("id", ids)
        .order("full_name")
    : { data: [] as any[] };

  const classNames = new Map<string, string>(
    ((classesRes.data as any[]) ?? []).map((c) => [c.id, c.name]),
  );
  const assignments = (assignRes.data as any[]) ?? [];
  const pending = (codesRes.data as any[]) ?? [];
  const list = (teachers as any[]) ?? [];

  return (
    <div className="space-y-5">
      {header}
      <CreateTeacherForm />

      {list.length === 0 ? (
        <div className="card px-4 py-10 text-center text-sm text-slate-400">
          {st("teacher.empty")}
        </div>
      ) : (
        <ul className="card divide-y divide-slate-100">
          {list.map((t) => {
            const mine = assignments
              .filter((a) => a.teacher_id === t.id)
              .map((a) => `${classNames.get(a.class_id) ?? "—"} · ${a.subject}`);
            return (
              <li key={t.id}>
                <Link href={`/teachers/${t.id}`} className="flex items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {t.full_name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {mine.length ? mine.join(", ") : st("teacher.noAssignment")}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 rtl:rotate-180" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {pending.length > 0 && (
        <section>
          <h2 className="section-title mb-2">{st("teacher.pending")}</h2>
          <ul className="card divide-y divide-slate-100">
            {pending.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {c.full_name}
                  </p>
                  <p className="truncate text-xs text-slate-500">{c.email}</p>
                </div>
                <span dir="ltr" className="font-mono text-sm font-bold text-brand-700">
                  {c.code}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
