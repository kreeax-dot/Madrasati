import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { NewStudentForm } from "@/components/director/NewStudentForm";
import { st } from "@/lib/i18n/server";

export default async function NewStudentPage() {
  await requireRole(["director"]);
  const supabase = createClient();
  // Les élèves déjà inscrits alimentent le rattachement à une fratrie.
  const [{ data: classes }, { data: existingStudents }] = await Promise.all([
    supabase.from("classes").select("id, name").order("name"),
    supabase.from("students").select("id, full_name").order("full_name"),
  ]);

  return (
    <div className="space-y-5">
      <Link
        href="/students"
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-soft border border-slate-100 text-slate-600"
      >
        <ArrowLeft className="h-5 w-5" />
      </Link>

      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {st("student.new.title")}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {st("student.new.hint")}
        </p>
      </div>

      <NewStudentForm
        classes={(classes as any[]) ?? []}
        existingStudents={(existingStudents as any[]) ?? []}
      />
    </div>
  );
}
