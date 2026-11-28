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
 * UUID qui ne correspond à aucune ligne.
 *
 * `.in("id", [])` avec un tableau vide produit une requête que PostgREST
 * refuse. Passer ce sentinelle garantit « zéro résultat » plutôt qu'une
 * erreur — ou, pire, un filtre ignoré qui renverrait toute la table.
 */
export const NO_MATCH = "00000000-0000-0000-0000-000000000000";
