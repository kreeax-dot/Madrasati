"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { weekKeyOf } from "@/lib/week";


export async function upsertCanteenMenu(formData: FormData) {
  const { profile } = await requireRole(["director"]);
  if (!profile.school_id) throw new Error("Aucune école assignée");
  const supabase = createClient();

  const weekStartRaw = String(formData.get("week_start") ?? "");
  // Même ancrage que la page de lecture : dimanche, premier jour de la
  // semaine scolaire. Les deux côtés doivent partager la définition, sinon
  // le directeur publie dans une semaine que personne ne lit.
  const [y, m, d] = weekStartRaw.split("-").map(Number);
  const weekStart = weekKeyOf(
    Number.isFinite(y) ? new Date(y, (m ?? 1) - 1, d ?? 1, 12) : new Date(),
  );
  const dayOfWeek = Number(formData.get("day_of_week") ?? -1);
  const starter = String(formData.get("starter") ?? "").trim() || null;
  const main = String(formData.get("main") ?? "").trim() || null;
  const dessert = String(formData.get("dessert") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (dayOfWeek < 0 || dayOfWeek > 6) throw new Error("Jour invalide");

  const { error } = await supabase
    .from("canteen_menus")
    .upsert(
      {
        school_id: profile.school_id,
        week_start: weekStart,
        day_of_week: dayOfWeek,
        starter,
        main,
        dessert,
        notes,
      },
      { onConflict: "school_id,week_start,day_of_week" },
    );
  if (error) throw new Error(error.message);

  revalidatePath("/canteen");
}

export async function deleteCanteenMenu(id: string) {
  await requireRole(["director"]);
  const supabase = createClient();
  const { error } = await supabase.from("canteen_menus").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/canteen");
}
