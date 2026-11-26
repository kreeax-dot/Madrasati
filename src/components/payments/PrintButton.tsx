"use client";

import { Printer } from "lucide-react";

/** Déclenche l'impression — le reste de la page est masqué par `.no-print`. */
export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="btn-primary px-4 py-2 text-sm"
    >
      <Printer className="h-4 w-4" />
      {label}
    </button>
  );
}
