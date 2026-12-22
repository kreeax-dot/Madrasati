"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Subscribes to inserts/updates/deletes on the given Supabase tables and triggers
 * a soft `router.refresh()` whenever something changes. Mounts as a leaf component
 * so the page itself stays a server component.
 *
 * Un événement arrive PAR LIGNE : facturer une classe de 18 élèves lançait 18
 * rechargements simultanés, et la page tournait vingt secondes. Les rafales
 * sont donc regroupées en un seul rechargement.
 */
const GROUP_MS = 500;

export function Realtime({ tables }: { tables: string[] }) {
  const router = useRouter();

  // `tables` est un nouveau tableau à chaque rendu serveur : on dépend de son
  // contenu, sinon chaque rechargement coupait puis rouvrait les canaux.
  const key = tables.join(",");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refreshSoon = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        router.refresh();
      }, GROUP_MS);
    };
    const supabase = createClient();
    const channels = key.split(",").map((table) =>
      supabase
        .channel(`rt-${table}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table },
          refreshSoon,
        )
        .subscribe(),
    );
    return () => {
      if (timer) clearTimeout(timer);
      channels.forEach((c) => supabase.removeChannel(c));
    };
  }, [key, router]);

  return null;
}
