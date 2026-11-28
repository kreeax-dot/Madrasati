import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceRoleKey } from "@/lib/supabase/admin";

export type PartnerInfo = {
  id: string;
  full_name: string;
  role: string;
  school_id: string | null;
};

/**
 * Résout l'identité des interlocuteurs d'une conversation.
 *
 * POURQUOI CE DÉTOUR
 *
 * La policy `profiles_self_select` n'autorise à lire que sa propre ligne,
 * plus toute l'école pour un directeur et tout pour le super-admin. Un élève
 * ou un parent ne peut donc PAS lire le profil du directeur qui lui écrit.
 *
 * Conséquence observée : la liste des messages affichait une conversation
 * sans nom, et l'ouvrir renvoyait un 404 — la page concluait « ce profil
 * n'existe pas » alors qu'elle n'avait simplement pas le droit de le voir.
 *
 * Élargir la policy exposerait l'email de chaque parent à tous les autres.
 * On lit donc l'identité avec la clé de service, en ne renvoyant que le nom,
 * le rôle et l'école — jamais l'email ni le téléphone. Le contrôle d'accès
 * reste entier ailleurs : c'est la RLS sur `messages` qui décide quelles
 * conversations existent, et l'appelant vérifie l'école.
 */
export async function resolvePartners(
  ids: string[],
): Promise<Map<string, PartnerInfo>> {
  const out = new Map<string, PartnerInfo>();
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return out;

  let reader: any = createClient();
  if (hasServiceRoleKey()) {
    try {
      reader = createAdminClient();
    } catch {
      // Pas de clé de service : on retombe sur le client utilisateur, qui
      // rendra moins de lignes mais ne cassera rien.
    }
  }

  const { data } = await reader
    .from("profiles")
    .select("id, full_name, role, school_id")
    .in("id", unique);

  for (const p of (data as any[]) ?? []) {
    out.set(p.id, {
      id: p.id,
      full_name: p.full_name,
      role: p.role,
      school_id: p.school_id ?? null,
    });
  }
  return out;
}
