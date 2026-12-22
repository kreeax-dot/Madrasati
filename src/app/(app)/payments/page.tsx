import { requireModule } from "@/lib/school";
import { Check, Clock, Wallet } from "lucide-react";
import { st, getServerLocale } from "@/lib/i18n/server";
import { TopBar } from "@/components/nav/TopBar";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Realtime } from "@/components/Realtime";
import { PaymentsExplorer } from "@/components/payments/PaymentsExplorer";
import { BulkPaymentSheet } from "@/components/payments/BulkPaymentSheet";

/** Lignes par page côté directeur. */
const PAGE_SIZE = 100;

type AmountRow = { amount: number | string; status: string };

function sumPayments(rows: AmountRow[]) {
  const acc = { paid: 0, pending: 0 };
  for (const p of rows) {
    if (p.status === "paid") acc.paid += Number(p.amount);
    else acc.pending += Number(p.amount);
  }
  return acc;
}

/** Supabase plafonne une réponse à 1000 lignes : on lit par paquets. */
async function allPaymentAmounts(
  supabase: ReturnType<typeof createClient>,
  schoolId: string,
): Promise<AmountRow[]> {
  const CHUNK = 1000;
  const rows: AmountRow[] = [];
  for (let from = 0; ; from += CHUNK) {
    const { data } = await supabase
      .from("payments")
      .select("amount, status")
      .eq("school_id", schoolId)
      .order("id")
      .range(from, from + CHUNK - 1);
    rows.push(...((data as AmountRow[] | null) ?? []));
    if (!data || data.length < CHUNK) return rows;
  }
}

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams?: { page?: string; status?: string };
}) {
  const { profile } = await requireRole(["director", "parent", "student"]);
  await requireModule("payments");
  const supabase = createClient();
  const isDirectorView = profile.role === "director";

  // PAGINATION — une école de 200 élèves sur 9 mois, c'est 1800 échéances.
  // Les charger toutes et les pousser au téléphone du directeur était le
  // principal poste de lenteur de cette page.
  const page = Math.max(1, Number(searchParams?.page ?? 1) || 1);
  const statusFilter = searchParams?.status ?? "";
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let paymentsQuery = supabase
    .from("payments")
    .select(
      "id, amount, status, due_date, paid_at, description, student_id, receipt_no",
      isDirectorView ? { count: "exact" } : {},
    )
    .order("due_date", { ascending: false });

  if (statusFilter === "paid" || statusFilter === "pending") {
    paymentsQuery =
      statusFilter === "paid"
        ? paymentsQuery.eq("status", "paid")
        : paymentsQuery.neq("status", "paid");
  }
  // Un parent n'a que les échéances de ses enfants : pas de pagination, la
  // liste tient sur un écran et couper l'historique serait une régression.
  if (isDirectorView) paymentsQuery = paymentsQuery.range(from, to);

  // Lancé en même temps que la liste, pour ne pas ajouter une vague.
  const allAmounts = isDirectorView
    ? allPaymentAmounts(supabase, profile.school_id ?? "")
    : null;

  let { data: paymentsRaw, count: totalCount, error: paymentsErr } =
    await paymentsQuery;

  // receipt_no n'existe pas tant que la v14 n'est pas appliquée.
  if (paymentsErr && (paymentsErr as any).code === "PGRST204") {
    let retry = supabase
      .from("payments")
      .select(
        "id, amount, status, due_date, paid_at, description, student_id",
        isDirectorView ? { count: "exact" } : {},
      )
      .order("due_date", { ascending: false });
    if (statusFilter === "paid" || statusFilter === "pending") {
      retry =
        statusFilter === "paid"
          ? retry.eq("status", "paid")
          : retry.neq("status", "paid");
    }
    if (isDirectorView) retry = retry.range(from, to);
    const r = await retry;
    paymentsRaw = r.data as any;
    totalCount = r.count ?? null;
  }

  const rawList = (paymentsRaw as any[]) ?? [];
  // Resolve student names via a separate query — avoids embedded-join crashes.
  let studentNameById = new Map<string, string>();
  if (rawList.length > 0) {
    const ids = Array.from(
      new Set(rawList.map((p) => p.student_id).filter(Boolean)),
    );
    if (ids.length > 0) {
      const { data: sts } = await supabase
        .from("students")
        .select("id, full_name")
        .in("id", ids);
      (sts ?? []).forEach((s: any) => studentNameById.set(s.id, s.full_name));
    }
  }
  const list = rawList.map((p) => ({
    ...p,
    students: p.student_id
      ? { full_name: studentNameById.get(p.student_id) ?? "—" }
      : null,
  }));
  // Côté directeur, `list` n'est qu'une PAGE de 100 lignes, éventuellement
  // filtrée : l'encaissé se calcule sur toute l'école, sinon il baisse dès
  // qu'on facture une classe.
  const totals = sumPayments(allAmounts ? await allAmounts : list);

  const isDirector = isDirectorView;

  if (isDirector) {
    const [{ data: students }, { data: classes }, { count: studentCount }] =
      await Promise.all([
        supabase.from("students").select("id, full_name").order("full_name"),
        supabase
          .from("classes")
          .select("id, name")
          .eq("school_id", profile.school_id ?? "")
          .order("name"),
        supabase
          .from("students")
          .select("id", { count: "exact", head: true })
          .eq("school_id", profile.school_id ?? ""),
      ]);

    const totalPages = Math.max(1, Math.ceil((totalCount ?? 0) / PAGE_SIZE));

    return (
      <div className="space-y-5">
        <Realtime tables={["payments"]} />
        <TopBar
          subtitle={st("page.payments.subtitle.director")}
          title={st("page.payments.title")}
          icon={<Wallet className="h-5 w-5" />}
          accent="from-emerald-500 to-emerald-700"
        />
        <Totals paid={totals.paid} pending={totals.pending} />
        <BulkPaymentSheet
          classes={(classes as any[]) ?? []}
          studentCount={studentCount ?? 0}
        />
        <PaymentsExplorer
          payments={list}
          students={(students as any[]) ?? []}
          page={page}
          totalPages={totalPages}
          totalCount={totalCount ?? list.length}
          statusFilter={statusFilter}
        />
      </div>
    );
  }

  // Parent / student view — clean split: upcoming (or overdue) vs history.
  const upcoming = list
    .filter((p) => p.status !== "paid")
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const history = list
    .filter((p) => p.status === "paid")
    .sort((a, b) =>
      (b.paid_at ?? b.due_date).localeCompare(a.paid_at ?? a.due_date),
    );
  const next = upcoming[0];

  return (
    <div className="space-y-5">
      <Realtime tables={["payments"]} />
      <TopBar
        subtitle={st("page.payments.subtitle.user")}
        title={st("page.payments.title")}
        icon={<Wallet className="h-5 w-5" />}
        accent="from-emerald-500 to-emerald-700"
      />

      {next ? (
        // Prochaine échéance : une carte blanche, la marge rouge à gauche —
        // c'est de l'urgent, mais on ne repeint pas l'écran pour autant.
        <div className="card relative overflow-hidden p-5 ps-6">
          <span aria-hidden className="absolute inset-y-0 start-0 w-[3px] bg-marge" />
          <p className="section-title">{st("page.payments.nextDue")}</p>
          <p className="mt-2 font-display text-[28px] font-extrabold leading-none tabular-nums text-encre">
            {formatCurrency(Number(next.amount))}
          </p>
          <p className="mt-2 text-sm text-texte">{next.description}</p>
          <p className="mt-1 text-xs font-semibold text-marge">
            {st("page.payments.payBefore")} {formatDate(next.due_date, getServerLocale())}
          </p>
        </div>
      ) : (
        <div className="card flex items-start gap-3 border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <Check className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold">
              {st("page.payments.allClear")}
            </p>
            <p className="mt-0.5 text-xs">{st("page.payments.allClearHint")}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Stat
          label={st("page.payments.settled")}
          value={formatCurrency(totals.paid)}
          tone="emerald"
        />
        <Stat
          label={st("page.payments.remaining")}
          value={formatCurrency(totals.pending)}
          tone="amber"
        />
      </div>

      <section>
        <div className="mb-2 flex items-center gap-2">
          <Clock className="h-4 w-4 text-amber-500" />
          <h2 className="section-title">{st("page.payments.upcoming")}</h2>
          <span className="text-[11px] text-slate-400">· {upcoming.length}</span>
        </div>
        {upcoming.length === 0 ? (
          <div className="card px-4 py-6 text-center text-sm text-slate-400">
            {st("page.payments.noneDue")}
          </div>
        ) : (
          <ul className="card divide-y divide-slate-100">
            {upcoming.map((p) => (
              <PaymentRow key={p.id} payment={p} />
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-center gap-2">
          <Wallet className="h-4 w-4 text-emerald-500" />
          <h2 className="section-title">{st("page.payments.history")}</h2>
          <span className="text-[11px] text-slate-400">· {history.length}</span>
        </div>
        {history.length === 0 ? (
          <div className="card px-4 py-6 text-center text-sm text-slate-400">
            {st("page.payments.noHistory")}
          </div>
        ) : (
          <ul className="card divide-y divide-slate-100">
            {history.map((p) => (
              <PaymentRow key={p.id} payment={p} historic />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function PaymentRow({
  payment,
  historic = false,
}: {
  payment: any;
  historic?: boolean;
}) {
  return (
    <li className="flex items-center justify-between gap-3 p-4">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-slate-900">
          {payment.description}
        </p>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {payment.students?.full_name ?? "—"} ·{" "}
          {historic && payment.paid_at
            ? `${st("page.payments.paidOn")} ${formatDate(payment.paid_at, getServerLocale())}`
            : `${st("page.payments.dueOn")} ${formatDate(payment.due_date, getServerLocale())}`}
        </p>
      </div>
      <div className="text-right">
        <p className="text-sm font-semibold text-slate-900">
          {formatCurrency(Number(payment.amount))}
        </p>
        <StatusBadge status={payment.status} />
      </div>
    </li>
  );
}

function Totals({ paid, pending }: { paid: number; pending: number }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Stat
        label={st("page.payments.collected")}
        value={formatCurrency(paid)}
        tone="emerald"
      />
      <Stat
        label={st("page.payments.pending")}
        value={formatCurrency(pending)}
        tone="amber"
      />
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "emerald" | "amber";
}) {
  const map: Record<string, string> = {
    emerald: "text-emerald-600",
    amber: "text-amber-600",
  };
  return (
    <div className="card p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className={`mt-1 text-xl font-bold ${map[tone]}`}>{value}</p>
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
