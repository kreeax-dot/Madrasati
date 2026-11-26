import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { NewClassForm } from "@/components/director/NewClassForm";
import { requireRole } from "@/lib/auth";
import { st } from "@/lib/i18n/server";

export default async function NewClassPage() {
  await requireRole(["director"]);
  return (
    <div className="space-y-5">
      <Link
        href="/classes"
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-soft border border-slate-100 text-slate-600"
      >
        <ArrowLeft className="h-5 w-5" />
      </Link>

      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {st("class.new.title")}
        </h1>
        <p className="mt-1 text-sm text-slate-600">{st("class.new.hint")}</p>
      </div>

      <NewClassForm />
    </div>
  );
}
