"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Layers, Loader2 } from "lucide-react";
import { createPaymentsBulk } from "@/app/actions/director";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { formatCurrency } from "@/lib/utils";

/**
 * Génération d'un échéancier complet.
 *
 * Le directeur choisit la portée (toute l'école ou une classe), le montant
 * mensuel, le mois de départ et le nombre de mensualités. L'aperçu du nombre
 * de lignes produites est affiché AVANT validation : générer 1800 échéances
 * par erreur se répare mal.
 */
export function BulkPaymentSheet({
  classes,
  studentCount,
}: {
  classes: { id: string; name: string }[];
  studentCount: number;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<"school" | "class">("school");
  const [classId, setClassId] = useState("");
  const [amount, setAmount] = useState("");
  const [months, setMonths] = useState("9");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const nbStudents = scope === "school" ? studentCount : null;
  const nbMonths = Number(months) || 0;
  const preview =
    nbStudents !== null && nbMonths > 0 ? nbStudents * nbMonths : null;
  const total =
    preview !== null && Number(amount) > 0 ? preview * Number(amount) : null;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setDone(null);
    const fd = new FormData(e.currentTarget);
    fd.set("scope", scope);
    if (scope === "class") fd.set("class_id", classId);
    startTransition(async () => {
      const res = await createPaymentsBulk(fd);
      if (!res.ok) return setError(res.error);
      setDone(
        `${res.created} ${t("bulk.created")}` +
          (res.skipped > 0 ? ` · ${res.skipped} ${t("bulk.skipped")}` : ""),
      );
      router.refresh();
    });
  }

  // Mois courant au format YYYY-MM, pour la valeur par défaut.
  const thisMonth = new Date().toISOString().slice(0, 7);

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setError(null);
          setDone(null);
        }}
        className="btn-ghost w-full"
      >
        <Layers className="h-4 w-4" />
        {open ? t("common.cancel") : t("bulk.cta")}
      </button>

      {open && (
        <form onSubmit={onSubmit} className="card space-y-3 p-4">
          <p className="text-xs text-slate-500">{t("bulk.hint")}</p>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setScope("school")}
              className={`rounded-xl px-3 py-2 text-sm font-medium transition ${
                scope === "school"
                  ? "bg-brand-600 text-white shadow-soft"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {t("bulk.wholeSchool")}
            </button>
            <button
              type="button"
              onClick={() => setScope("class")}
              className={`rounded-xl px-3 py-2 text-sm font-medium transition ${
                scope === "class"
                  ? "bg-brand-600 text-white shadow-soft"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {t("bulk.oneClass")}
            </button>
          </div>

          {scope === "class" && (
            <div>
              <label className="label">{t("student.class")}</label>
              <select
                required
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="input"
              >
                <option value="">{t("common.select")}</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="label">{t("common.description")}</label>
            <input
              name="description"
              required
              maxLength={80}
              className="input"
              placeholder={t("bulk.labelPlaceholder")}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">{t("bulk.monthlyAmount")}</label>
              <input
                name="amount"
                type="number"
                min="1"
                step="any"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="label">{t("bulk.months")}</label>
              <input
                name="months"
                type="number"
                min="1"
                max="24"
                required
                value={months}
                onChange={(e) => setMonths(e.target.value)}
                className="input"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">{t("bulk.startMonth")}</label>
              <input
                name="start_month"
                type="month"
                required
                defaultValue={thisMonth}
                className="input"
              />
            </div>
            <div>
              <label className="label">{t("bulk.dueDay")}</label>
              <input
                name="due_day"
                type="number"
                min="1"
                max="28"
                defaultValue={5}
                className="input"
              />
            </div>
          </div>

          {preview !== null && preview > 0 && (
            <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
              {t("bulk.preview")}{" "}
              <span className="font-semibold text-slate-900">
                {preview} {t("bulk.rows")}
              </span>
              {total !== null && (
                <>
                  {" · "}
                  <span className="font-semibold text-slate-900">
                    {formatCurrency(total)}
                  </span>
                </>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          {done && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              <Check className="h-4 w-4 shrink-0" />
              {done}
            </div>
          )}

          <button
            type="submit"
            disabled={pending}
            className="btn-primary w-full disabled:opacity-60"
          >
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("bulk.generate")}
          </button>
        </form>
      )}
    </div>
  );
}
