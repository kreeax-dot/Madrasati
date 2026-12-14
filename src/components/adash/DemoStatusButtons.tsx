"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { adminSetDemoStatus } from "@/app/actions/console";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: "new", label: "Nouvelle" },
  { value: "contacted", label: "Contactée" },
  { value: "done", label: "Traitée" },
] as const;

/** Statut d'une demande : nouvelle → contactée → traitée. */
export function DemoStatusButtons({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="inline-flex overflow-hidden rounded-md border border-trait text-xs font-medium">
      {OPTIONS.map((o, i) => (
        <button
          key={o.value}
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              await adminSetDemoStatus(id, o.value);
              router.refresh();
            })
          }
          className={cn(
            "px-2.5 py-1 transition disabled:opacity-60",
            i > 0 && "border-s border-trait",
            status === o.value ? "bg-encre text-white" : "bg-white text-texte-2 hover:text-encre",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
