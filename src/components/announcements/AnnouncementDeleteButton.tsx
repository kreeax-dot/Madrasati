"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { deleteAnnouncement } from "@/app/actions/director";
import { useTranslation } from "@/lib/i18n/LanguageProvider";

/**
 * Retirer une annonce de la liste.
 *
 * Une confirmation, parce que l'effacement vaut pour tout le monde : les
 * familles ne la verront plus non plus. Le premier appui transforme le
 * bouton en « Confirmer », un second l'efface — pas de fenêtre système, qui
 * s'afficherait en français même pour un directeur en arabe.
 */
export function AnnouncementDeleteButton({ id }: { id: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onDelete() {
    setError(null);
    startTransition(async () => {
      const res = await deleteAnnouncement(id);
      if (!res.ok) {
        setError(res.error ?? "Erreur");
        setConfirming(false);
        return;
      }
      router.refresh();
    });
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-trait text-texte-2 transition hover:border-marge hover:text-marge"
        aria-label={t("common.delete")}
        title={t("common.delete")}
      >
        <Trash2 className="h-4 w-4" strokeWidth={1.6} />
      </button>
    );
  }

  return (
    <div className="flex w-full flex-wrap items-center gap-2 rounded-md bg-marge-bg px-3 py-2">
      <p className="min-w-0 flex-1 text-xs text-texte">
        {error ?? t("announcement.deleteConfirm")}
      </p>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="btn-ghost px-3 py-1.5 text-xs"
        disabled={pending}
      >
        {t("common.cancel")}
      </button>
      <button
        type="button"
        onClick={onDelete}
        className="btn-danger px-3 py-1.5 text-xs"
        disabled={pending}
      >
        {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        {t("common.delete")}
      </button>
    </div>
  );
}
