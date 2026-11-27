import { createAdminClient } from "@/lib/supabase/admin";
import { requireSuperAdmin } from "@/lib/auth";
import { StudentsConsole } from "@/components/adash/StudentsConsole";

/** Plafond de chargement : au-delà, la console avertit plutôt que de
 *  tronquer en silence. */
const MAX_ROWS = 1000;

export default async function ConsoleStudentsPage() {
  await requireSuperAdmin();
  const admin = createAdminClient();

  const [schoolsRes, studentsRes, linkedRes, studentCodesRes, parentCodesRes] =
    await Promise.all([
      admin.from("schools").select("id, name").order("name"),
      admin
        .from("students")
        .select("id, school_id, full_name, class_name, date_of_birth, parent_id", {
          count: "exact",
        })
        .order("full_name")
        .limit(MAX_ROWS),
      // Comptes élèves : profiles.student_id pointe vers l'élève (migration v3).
      admin.from("profiles").select("id, email, role, student_id"),
      // Codes encore valables — un seul par élève, les anciens sont consommés.
      admin.from("student_codes").select("code, student_id").is("used_at", null),
      admin.from("parent_codes").select("code, student_id").is("used_at", null),
    ]);

  const schools = (schoolsRes.data ?? []) as { id: string; name: string }[];
  const students = (studentsRes.data ?? []) as any[];

  const profiles = (linkedRes.data ?? []) as any[];
  // Deux rattachements distincts : le compte DE l'élève porte student_id,
  // celui du parent est référencé par students.parent_id.
  const accountByStudent = new Map<string, { id: string; email: string }>();
  const profileById = new Map<string, { id: string; email: string }>();
  for (const p of profiles) {
    profileById.set(p.id, { id: p.id, email: p.email });
    if (p.student_id) accountByStudent.set(p.student_id, { id: p.id, email: p.email });
  }

  const studentCodeBy = new Map<string, string>();
  for (const c of studentCodesRes.data ?? []) {
    studentCodeBy.set((c as any).student_id, (c as any).code);
  }
  const parentCodeBy = new Map<string, string>();
  for (const c of parentCodesRes.data ?? []) {
    parentCodeBy.set((c as any).student_id, (c as any).code);
  }

  return (
    <StudentsConsole
      schools={schools}
      students={students.map((s) => ({
        id: s.id,
        school_id: s.school_id,
        full_name: s.full_name,
        class_name: s.class_name ?? null,
        date_of_birth: s.date_of_birth ?? null,
        account: accountByStudent.get(s.id) ?? null,
        parentAccount: s.parent_id ? (profileById.get(s.parent_id) ?? null) : null,
        studentCode: studentCodeBy.get(s.id) ?? null,
        parentCode: parentCodeBy.get(s.id) ?? null,
      }))}
      totalCount={studentsRes.count ?? students.length}
      maxRows={MAX_ROWS}
    />
  );
}
