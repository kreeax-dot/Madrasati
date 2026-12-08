import { createAdminClient, hasServiceRoleKey } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Le journal répond à la seule question qui bloque une délégation :
 * « qu'est-ce qu'il a fait ? »
 *
 * On écrit une PHRASE au moment de l'action, pas un identifiant à
 * reconstituer plus tard. Deux raisons : l'appel remplace l'appel précédent,
 * donc les tables métier ne gardent aucune trace de ce qui a été effacé ; et
 * un directeur ne lira jamais un journal qu'il faut déchiffrer.
 *
 * Le journal n'est JAMAIS bloquant. Une écriture ratée ne doit pas empêcher
 * un appel d'être enregistré — on perdrait l'information utile pour sauver
 * l'information accessoire.
 */
export async function logActivity(entry: {
  schoolId: string;
  actorId: string;
  actorName: string;
  action: string;
  summary: string;
  classId?: string | null;
  subject?: string | null;
}): Promise<void> {
  try {
    const db = hasServiceRoleKey() ? createAdminClient() : createClient();
    await db.from("activity_log").insert({
      school_id: entry.schoolId,
      actor_id: entry.actorId,
      actor_name: entry.actorName,
      action: entry.action,
      summary: entry.summary,
      class_id: entry.classId ?? null,
      subject: entry.subject ?? null,
    });
  } catch (err) {
    console.warn("[logActivity] ignoré :", err);
  }
}
