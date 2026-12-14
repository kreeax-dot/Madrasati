import { cache } from "react";
import { redirect } from "next/navigation";
import { isModuleOn, type ModuleKey } from "@/lib/modules";
import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import type { School } from "@/types/database";

export const getCurrentSchool = cache(_getCurrentSchool);

async function _getCurrentSchool(): Promise<School | null> {
  const { profile } = await getSessionProfile();
  if (!profile.school_id) return null;
  const supabase = createClient();
  const { data } = await supabase
    .from("schools")
    .select("*")
    .eq("id", profile.school_id)
    .maybeSingle<School>();
  return data ?? null;
}

/**
 * Ferme une page dont le module est coupé pour l'école : une crèche qui
 * tape /grades revient sur son accueil au lieu de voir un écran vide.
 */
export async function requireModule(key: ModuleKey): Promise<void> {
  const school = await getCurrentSchool();
  if (school && !isModuleOn(school.features, key)) redirect("/dashboard");
}
