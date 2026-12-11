import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { getCurrentSchool } from "@/lib/school";
import { formatCurrency, formatDate } from "@/lib/utils";
import { amountInWords } from "@/lib/amount-words";
import { st, getServerLocale } from "@/lib/i18n/server";
import { PrintButton } from "@/components/payments/PrintButton";

/**
 * Reçu de paiement, pensé pour être imprimé et remis au parent.
 *
 * On passe par le client UTILISATEUR (pas le service-role) : si la RLS ne
 * rend pas la ligne, c'est que la personne n'a pas à la voir. Un directeur
 * voit les reçus de son école, un parent ceux de ses enfants.
 *
 * Le NIF et le RC de l'école sont imprimés en en-tête : en Algérie un reçu
 * sans ces mentions n'est pas opposable, et le décret 26-310 soumet
 * désormais les écoles privées à une inspection financière.
 */
export default async function ReceiptPage({
  params,
}: {
  params: { id: string };
}) {
  await requireRole(["director", "parent", "student"]);
  const supabase = createClient();
  const school = await getCurrentSchool();

  // receipt_no / method n'existent qu'à partir de la migration v14.
  let payment: any = null;
  {
    const full = await supabase
      .from("payments")
      .select(
        "id, amount, status, due_date, paid_at, description, student_id, receipt_no, method",
      )
      .eq("id", params.id)
      .maybeSingle();
    if (full.error && (full.error as any).code === "PGRST204") {
      const fallback = await supabase
        .from("payments")
        .select("id, amount, status, due_date, paid_at, description, student_id")
        .eq("id", params.id)
        .maybeSingle();
      payment = fallback.data;
    } else {
      payment = full.data;
    }
  }
  if (!payment) notFound();

  const { data: student } = await supabase
    .from("students")
    .select("full_name, class_id")
    .eq("id", payment.student_id)
    .maybeSingle();

  let className: string | null = null;
  if ((student as any)?.class_id) {
    const { data: cls } = await supabase
      .from("classes")
      .select("name")
      .eq("id", (student as any).class_id)
      .maybeSingle();
    className = (cls as any)?.name ?? null;
  }

  const amount = Number(payment.amount);
  const isPaid = payment.status === "paid";
  const methodLabel =
    payment.method === "cheque"
      ? st("receipt.cheque")
      : payment.method === "virement"
        ? st("receipt.transfer")
        : st("receipt.cash");

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between gap-3">
        <Link
          href="/payments"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-100 bg-white text-slate-600 shadow-soft"
          aria-label={st("common.back")}
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <PrintButton label={st("receipt.print")} />
      </div>

      <article className="print-sheet card overflow-hidden p-0">
        {/* En-tête : identité de l'école */}
        <header className="border-b border-slate-200 p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-lg font-bold leading-tight text-slate-900">
                {school?.name ?? "—"}
              </h1>
              {school?.address && (
                <p className="mt-0.5 text-xs text-slate-500">{school.address}</p>
              )}
              <p className="mt-0.5 text-xs text-slate-500">
                {[school?.phone, (school as any)?.email]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {((school as any)?.nif || (school as any)?.rc) && (
                <p className="mt-1 font-mono text-[10px] uppercase tracking-wide text-slate-500">
                  {(school as any)?.nif && `NIF ${(school as any).nif}`}
                  {(school as any)?.nif && (school as any)?.rc && " · "}
                  {(school as any)?.rc && `RC ${(school as any).rc}`}
                </p>
              )}
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                {st("receipt.title")}
              </p>
              {payment.receipt_no ? (
                <p className="font-mono text-base font-bold text-slate-900">
                  {payment.receipt_no}
                </p>
              ) : (
                <p className="font-mono text-xs text-slate-400">—</p>
              )}
            </div>
          </div>
        </header>

        {/* Corps */}
        <div className="space-y-4 p-5">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <Field label={st("receipt.student")} value={(student as any)?.full_name ?? "—"} />
            <Field label={st("student.class")} value={className ?? "—"} />
            <Field label={st("common.description")} value={payment.description} />
            <Field
              label={isPaid ? st("receipt.paidOn") : st("page.payments.dueOn")}
              value={formatDate(isPaid && payment.paid_at ? payment.paid_at : payment.due_date, getServerLocale())}
            />
            {isPaid && (
              <Field label={st("receipt.method")} value={methodLabel} />
            )}
          </dl>

          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              {st("receipt.amount")}
            </p>
            <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
              {formatCurrency(amount)}
            </p>
            <p className="mt-1 text-xs italic leading-relaxed text-slate-600">
              Arrêté à la somme de {amountInWords(amount)}.
            </p>
          </div>

          {isPaid ? (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">
              <Check className="h-4 w-4 shrink-0" />
              {st("page.payments.status.paid")}
            </div>
          ) : (
            <div className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">
              {st("page.payments.status.pending")}
            </div>
          )}
        </div>

        {/* Pied : signature */}
        <footer className="flex items-end justify-between gap-6 border-t border-slate-200 p-5 pt-8">
          <p className="text-[10px] text-slate-400">
            {formatDate(new Date(), getServerLocale())}
          </p>
          <div className="text-center">
            <div className="h-10 w-40 border-b border-slate-300" />
            <p className="mt-1 text-[10px] text-slate-400">
              Signature et cachet
            </p>
          </div>
        </footer>
      </article>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </dt>
      <dd className="mt-0.5 truncate text-sm font-medium text-slate-900">
        {value}
      </dd>
    </div>
  );
}
