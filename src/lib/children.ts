import { createClient } from "@/lib/supabase/server";

/**
 * Identifiants des enfants d'un parent.
 *
 * Source de vérité : `student_parents` (migration v18), qui contient TOUS
 * les parents d'un élève — le premier comme le second. Lire
 * `students.parent_id` ne renverrait que le premier, et le second parent
 * verrait une application vide sans comprendre pourquoi.
 *
 * Repli sur `students.parent_id` tant que la v18 n'est pas appliquée : un
 * déploiement qui précède une migration ne doit pas priver les parents de
 * leur application.
 */
export async function childIdsOf(parentId: string): Promise<string[]> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("student_parents")
    .select("student_id")
    .eq("parent_id", parentId);

  if (!error) {
    return (data ?? []).map((r: any) => r.student_id as string);
  }

  const missingTable = error.message
    ?.toLowerCase()
    .includes("could not find the table");
  if (!missingTable) return [];

  const { data: legacy } = await supabase
    .from("students")
    .select("id")
    .eq("parent_id", parentId);
  return (legacy ?? []).map((r: any) => r.id as string);
}

/**
 * Les classes d'une famille : celle de l'élève connecté, ou celles de tous
 * les enfants d'un parent.
 *
 * La RLS laisse lire les devoirs et les examens à l'échelle de l'école (un
 * emploi du temps ou un devoir ne sont pas des données personnelles, voir
 * v19) : c'est donc à CHAQUE requête d'une famille de se limiter à ses
 * classes. Sans ça, Lina (4ème A) voyait les devoirs de la 1ère et de la 2ème
 * année. Renvoie [NO_MATCH] si la famille n'a aucune classe, pour qu'un
 * `.in()` ne renvoie rien plutôt que d'être refusé.
 */
export async function familyClassIds(
  profile: { role: string; student_id?: string | null; id: string },
  childIds?: string[],
): Promise<string[]> {
  const supabase = createClient();
  let studentIds: string[] = [];
  if (profile.role === "student" && profile.student_id) studentIds = [profile.student_id];
  else if (profile.role === "parent") studentIds = childIds ?? (await childIdsOf(profile.id));
  if (studentIds.length === 0) return [NO_MATCH];
  const { data } = await supabase.from("students").select("class_id").in("id", studentIds);
  const ids = Array.from(
    new Set(((data as any[]) ?? []).map((s) => s.class_id as string | null).filter(Boolean)),
  ) as string[];
  return ids.length ? ids : [NO_MATCH];
}

/**
 * UUID qui ne correspond à aucune ligne.
 *
 * `.in("id", [])` avec un tableau vide produit une requête que PostgREST
 * refuse. Passer ce sentinelle garantit « zéro résultat » plutôt qu'une
 * erreur — ou, pire, un filtre ignoré qui renverrait toute la table.
 */
export const NO_MATCH = "00000000-0000-0000-0000-000000000000";
