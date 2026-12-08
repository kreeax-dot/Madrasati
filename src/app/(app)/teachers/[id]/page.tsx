import { notFound } from "next/navigation";
import { UserCheck } from "lucide-react";
import { TopBar } from "@/components/nav/TopBar";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceRoleKey } from "@/lib/supabase/admin";
import { st } from "@/lib/i18n/server";
import { AssignmentEditor } from "@/components/teacher/AssignmentEditor";
import { ActivityList } from "@/components/teacher/ActivityList";
import type { ActivityEntry } from "@/types/database";

export default async function TeacherPage({
  params,
}: {
  params: { id: string };
}) {
  const { profile } = await requireRole(["director"]);
  const schoolId = profile.school_id!;
  const db = hasServiceRoleKey() ? createAdminClient() : createClient();

  // Un enseignant qui n'exerce pas chez nous n'existe pas pour nous.
  const { data: link } = await db
    .from("teacher_schools")
    .select("id")
    .eq("teacher_id", params.id)
    .eq("school_id", schoolId)
    .maybeSingle();
  if (!link) notFound();

  const [teacherRes, assignRes, classesRes, schedulesRes, logRes] =
    await Promise.all([
      db.from("profiles").select("full_name, email").eq("id", params.id).maybeSingle(),
      db
        .from("teacher_assignments")
        .select("class_id, subject")
        .eq("teacher_id", params.id)
        .eq("school_id", schoolId),
      db.from("classes").select("id, name").eq("school_id", schoolId).order("name"),
      db.from("schedules").select("subject").eq("school_id", schoolId),
      db
        .from("activity_log")
        .select("*")
        .eq("actor_id", params.id)
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

  const teacher = teacherRes.data as { full_name: string; email: string } | null;
  if (!teacher) notFound();

  return (
    <div className="space-y-5">
      <TopBar
        subtitle={teacher.email}
        title={teacher.full_name}
        icon={<UserCheck className="h-5 w-5" />}
        accent="from-teal-500 to-teal-700"
      />

      <section>
        <h2 className="section-title mb-2">{st("teacher.assignments")}</h2>
        <AssignmentEditor
          teacherId={params.id}
          classes={(classesRes.data as any[]) ?? []}
          subjects={Array.from(
            new Set(((schedulesRes.data as any[]) ?? []).map((s) => s.subject as string)),
          ).sort()}
          initial={((assignRes.data as any[]) ?? []).map((a) => ({
            classId: a.class_id,
            subject: a.subject,
          }))}
        />
      </section>

      <section>
        <h2 className="section-title mb-2">{st("teacher.activity")}</h2>
        <div className="card px-4 py-2">
          <ActivityList entries={(logRes.data as ActivityEntry[]) ?? []} />
        </div>
      </section>
    </div>
  );
}
