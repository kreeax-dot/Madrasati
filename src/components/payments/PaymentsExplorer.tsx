"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Receipt,
  Search,
} from "lucide-react";
import { createPayment, markPaymentPaid } from "@/app/actions/director";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/LanguageProvider";

type Payment = {
  id: string;
  amount: number | string;
  status: "paid" | "pending" | "overdue";
  due_date: string;
  description: string;
  student_id: string;
  students?: { full_name: string } | null;
};

type Student = { id: string; full_name: string };

type Filter = "all" | "pending" | "paid";

export function PaymentsExplorer({
  payments,
  students,
  page = 1,
  totalPages = 1,
  totalCount,
  statusFilter = "",
}: {
  payments: Payment[];
  students: Student[];
  /** Page courante (1-indexée) — la liste est paginée côté serveur. */
  page?: number;
  totalPages?: number;
  /** Nombre total d'échéances, toutes pages confondues. */
  totalCount?: number;
  /** Filtre de statut appliqué côté serveur, via l'URL. */
  statusFilter?: string;
}) {
  const { t, locale } = useTranslation();
  // Le filtre de statut est passé en URL pour qu'il porte sur TOUTE la base
  // et pas seulement sur les 100 lignes chargées. La recherche texte, elle,
  // reste locale à la page affichée — c'est signalé à l'utilisateur.
  const filter: Filter =
    statusFilter === "paid" || statusFilter === "pending"
      ? (statusFilter as Filter)
      : "all";
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [optimisticPaid, setOptimisticPaid] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return payments.filter((p) => {
      if (!q) return true;
      return (
        p.description.toLowerCase().includes(q) ||
        (p.students?.full_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [payments, query]);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        const res = await createPayment(fd);
        if (!res.ok) return setError(res.error);
        (e.target as HTMLFormElement).reset();
        setOpen(false);
      } catch (err: any) {
        setError(err?.message ?? "Erreur");
      }
    });
  }

  function onMarkPaid(id: string) {
    setError(null);
    setOptimisticPaid((prev) => new Set(prev).add(id));
    startTransition(async () => {
      const res = await markPaymentPaid(id);
      if (!res.ok) {
        // Not actually paid — undo the optimistic badge.
        setOptimisticPaid((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        setError(res.error);
      }
    });
  }

  return (
    <div className="space-y-4">
      <button onClick={() => setOpen((v) => !v)} className="btn-primary w-full">
        <Plus className="h-4 w-4" />
        {open ? "Annuler" : "Nouveau paiement"}
      </button>

      {open && (
        <form onSubmit={onSubmit} className="card space-y-3 p-4">
          <div>
            <label className="label">{t("role.student")}</label>
            <select name="student_id" required className="input">
              <option value="">{t("common.select")}</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.full_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Description</label>
            <input
              name="description"
              required
              className="input"
              placeholder="Frais mensuels — Mai"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Montant (DZD)</label>
              <input name="amount" type="number" min="1" required className="input" placeholder="12000" />
            </div>
            <div>
              <label className="label">{t("page.payments.dueOn")}</label>
              <input name="due_date" type="date" required className="input" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="already_paid" className="h-4 w-4" />
            {t("page.payments.alreadyPaid")}
          </label>
          {error && (
            <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          <button type="submit" disabled={pending} className="btn-primary w-full">
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            Enregistrer
          </button>
        </form>
      )}

      <div className="relative">
        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="input pl-10"
          placeholder={t("common.search")}
        />
      </div>

      <div className="flex items-center gap-2">
        <FilterLink active={filter === "all"} status="">
          {t("common.all")}
        </FilterLink>
        <FilterLink active={filter === "pending"} status="pending">
          {t("page.payments.pending")}
        </FilterLink>
        <FilterLink active={filter === "paid"} status="paid">
          {t("page.payments.filterPaid")}
        </FilterLink>
        {typeof totalCount === "number" && (
          <span className="ml-auto shrink-0 text-[11px] text-slate-400">
            {totalCount} {t("bulk.rows")}
          </span>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="card px-4 py-10 text-center text-sm text-slate-400">
          {t("page.payments.empty")}
        </div>
      ) : (
        <ul className="card divide-y divide-slate-100">
          {filtered.map((p) => {
            const isPaid =
              p.status === "paid" || optimisticPaid.has(p.id);
            return (
              <li
                key={p.id}
                className="flex items-center justify-between gap-3 p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {p.description}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {p.students?.full_name ?? "—"} · {formatDate(p.due_date, locale)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">
                    {formatCurrency(Number(p.amount))}
                  </p>
                  {isPaid ? (
                    <Link
                      href={`/payments/${p.id}/receipt`}
                      className="mt-1 inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 active:scale-[0.97]"
                    >
                      <Receipt className="h-3 w-3" />
                      {t("receipt.title")}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onMarkPaid(p.id)}
                      disabled={pending}
                      className="mt-1 inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 active:scale-[0.97]"
                    >
                      <Check className="h-3 w-3" />
                      {t("page.payments.markPaid")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination page={page} totalPages={totalPages} status={statusFilter} />
    </div>
  );
}

/**
 * Filtre de statut sous forme de lien : il repart au serveur, donc il porte
 * sur l'ensemble des échéances et pas uniquement sur la page chargée.
 */
function FilterLink({
  active,
  status,
  children,
}: {
  active: boolean;
  status: string;
  children: React.ReactNode;
}) {
  const href = status ? `/payments?status=${status}` : "/payments";
  return (
    <Link
      href={href}
      scroll={false}
      className={`shrink-0 rounded-md border px-3 py-1.5 text-xs font-medium transition ${
        active
          ? "border-encre bg-encre text-white"
          : "border-trait bg-white text-slate-600 hover:border-slate-300"
      }`}
    >
      {children}
    </Link>
  );
}

function Pagination({
  page,
  totalPages,
  status,
}: {
  page: number;
  totalPages: number;
  status: string;
}) {
  if (totalPages <= 1) return null;
  const q = (p: number) =>
    `/payments?page=${p}${status ? `&status=${status}` : ""}`;
  return (
    <nav className="flex items-center justify-between gap-3 pt-1">
      {page > 1 ? (
        <Link href={q(page - 1)} scroll={false} className="btn-ghost px-3 py-2">
          <ChevronLeft className="h-4 w-4" />
        </Link>
      ) : (
        <span className="px-3 py-2 opacity-30">
          <ChevronLeft className="h-4 w-4" />
        </span>
      )}
      <span className="text-xs font-medium text-slate-500">
        {page} / {totalPages}
      </span>
      {page < totalPages ? (
        <Link href={q(page + 1)} scroll={false} className="btn-ghost px-3 py-2">
          <ChevronRight className="h-4 w-4" />
        </Link>
      ) : (
        <span className="px-3 py-2 opacity-30">
          <ChevronRight className="h-4 w-4" />
        </span>
      )}
    </nav>
  );
}

function Pill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-md border px-3 py-1.5 text-xs font-medium transition ${
        active
          ? "border-encre bg-encre text-white"
          : "border-trait bg-white text-slate-600 hover:border-slate-300"
      }`}
    >
      {children}
    </button>
  );
}
