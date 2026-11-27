"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireSuperAdmin } from "@/lib/auth";
import {
  actionCatch,
  actionError,
  type ActionResult,
} from "@/lib/action-result";

/**
 * Actions de la console super-admin.
 *
 * Elles sont séparées de `admin.ts` (qui gère les écoles) parce qu'elles
 * franchissent la frontière multi-école : la console voit les élèves et les
 * comptes de TOUTES les écoles. C'est précisément ce que `director.ts`
 * s'interdit, et je préfère que cette capacité vive dans un fichier qu'on
 * ouvre en sachant ce qu'il fait.
 *
 * Toutes renvoient un `ActionResult` au lieu de lever : une exception suivie
 * d'un `revalidatePath` produit une erreur de digest Next.js illisible.
 */

function clean(fd: FormData, key: string): string {
  return String(fd.get(key) ?? "").trim();
}

function revalidateConsole() {
  revalidatePath("/adash");
  revalidatePath("/adash/students");
  revalidatePath("/adash/accounts");
  revalidatePath("/adash/schools");
}

export async function adminCreateStudent(
  formData: FormData,
): Promise<ActionResult> {
  try {
    await requireSuperAdmin();

    const schoolId = clean(formData, "school_id");
    const fullName = clean(formData, "full_name");
    if (!schoolId) return actionError("École requise.", "validate");
    if (!fullName) return actionError("Nom de l'élève requis.", "validate");

    const payload: Record<string, unknown> = {
      school_id: schoolId,
      full_name: fullName,
      class_name: clean(formData, "class_name") || null,
      date_of_birth: clean(formData, "date_of_birth") || null,
    };

    const admin = createAdminClient();
    const { error } = await admin.from("students").insert(payload);
    if (error) return actionError(error.message, "insert");

    revalidateConsole();
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "adminCreateStudent");
  }
}

export async function adminUpdateStudent(
  formData: FormData,
): Promise<ActionResult> {
  try {
    await requireSuperAdmin();

    const id = clean(formData, "id");
    const fullName = clean(formData, "full_name");
    if (!id) return actionError("Élève requis.", "validate");
    if (!fullName) return actionError("Nom de l'élève requis.", "validate");

    const patch: Record<string, unknown> = {
      full_name: fullName,
      class_name: clean(formData, "class_name") || null,
      date_of_birth: clean(formData, "date_of_birth") || null,
    };
    // L'école ne change que si le formulaire la renvoie : un transfert
    // d'établissement est une opération délibérée, pas un effet de bord.
    const schoolId = clean(formData, "school_id");
    if (schoolId) patch.school_id = schoolId;

    const admin = createAdminClient();
    const { error } = await admin.from("students").update(patch).eq("id", id);
    if (error) return actionError(error.message, "update");

    revalidateConsole();
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "adminUpdateStudent");
  }
}

export async function adminDeleteStudent(
  studentId: string,
): Promise<ActionResult> {
  try {
    await requireSuperAdmin();
    if (!studentId) return actionError("Élève requis.", "validate");

    const admin = createAdminClient();

    // Les photos de l'élève ne sont pas couvertes par le cascade SQL : elles
    // vivent dans le storage. Suppression au mieux, jamais bloquante.
    try {
      const { data: student } = await admin
        .from("students")
        .select("school_id, avatar_url")
        .eq("id", studentId)
        .maybeSingle();
      const schoolId = (student as any)?.school_id as string | undefined;
      if (schoolId) {
        const { data: files } = await admin.storage
          .from("avatars")
          .list(schoolId, { limit: 1000, search: studentId });
        if (files?.length) {
          await admin.storage
            .from("avatars")
            .remove(files.map((f) => `${schoolId}/${f.name}`));
        }
      }
    } catch {
      // sans conséquence : la ligne SQL reste la source de vérité
    }

    const { error } = await admin.from("students").delete().eq("id", studentId);
    if (error) return actionError(error.message, "delete");

    revalidateConsole();
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "adminDeleteStudent");
  }
}

/**
 * Supprime un compte utilisateur : l'entrée `auth.users` ET son profil, que
 * le cascade de `profiles.id` emporte automatiquement.
 *
 * Deux garde-fous : on ne supprime pas le compte avec lequel on est connecté,
 * et on ne supprime pas le dernier super-admin — sans quoi plus personne ne
 * peut entrer dans la console, et cela ne se rattrape que dans Supabase.
 */
export async function adminDeleteAccount(
  profileId: string,
): Promise<ActionResult> {
  try {
    const { userId } = await requireSuperAdmin();
    if (!profileId) return actionError("Compte requis.", "validate");
    if (profileId === userId) {
      return actionError(
        "Vous ne pouvez pas supprimer le compte avec lequel vous êtes connecté.",
        "self",
      );
    }

    const admin = createAdminClient();

    const { data: target } = await admin
      .from("profiles")
      .select("role")
      .eq("id", profileId)
      .maybeSingle();

    if ((target as any)?.role === "super_admin") {
      const { count } = await admin
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "super_admin");
      if ((count ?? 0) <= 1) {
        return actionError(
          "C'est le dernier super-admin : le supprimer fermerait la console.",
          "last_admin",
        );
      }
    }

    const { error } = await admin.auth.admin.deleteUser(profileId);
    if (error) return actionError(error.message, "deleteUser");

    revalidateConsole();
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "adminDeleteAccount");
  }
}

/**
 * Suppression groupée — l'outil de tri après une phase de tests.
 * Chaque compte passe par `adminDeleteAccount`, donc par ses garde-fous ; on
 * rapporte le nombre réellement supprimé plutôt que d'échouer au premier
 * refus.
 */
export async function adminDeleteAccounts(
  profileIds: string[],
): Promise<ActionResult<{ deleted: number; skipped: string[] }>> {
  try {
    await requireSuperAdmin();
    if (!profileIds?.length) return actionError("Aucun compte sélectionné.", "validate");

    let deleted = 0;
    const skipped: string[] = [];
    for (const id of profileIds) {
      const res = await adminDeleteAccount(id);
      if (res.ok) deleted += 1;
      else skipped.push(res.error);
    }

    revalidateConsole();
    return { ok: true, deleted, skipped };
  } catch (err) {
    return actionCatch(err, "adminDeleteAccounts");
  }
}
