"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { generateCode } from "@/lib/codes";
import {
  actionCatch,
  actionError,
  type ActionResult,
} from "@/lib/action-result";
import type { SchoolFeatures } from "@/types/database";

export async function createSchool(formData: FormData) {
  await requireRole(["super_admin"]);

  const name = String(formData.get("name") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim() || null;
  const phone = String(formData.get("phone") ?? "").trim() || null;
  if (!name) throw new Error("Nom requis");

  const admin = createAdminClient();
  // Always create as active with the full default feature set — never rely on
  // a column default that might not be in sync after partial migrations.
  const { data, error } = await admin
    .from("schools")
    .insert({
      name,
      address,
      phone,
      is_active: true,
      features: {
        payments: true,
        messages: true,
        absences: true,
        schedule: true,
        parentAccounts: true,
        secondParent: false,
      },
    })
    .select("id")
    .single();
  if (error) {
    if (error.message?.toLowerCase().includes("does not exist")) {
      throw new Error(
        `Schéma incomplet : ${error.message}. Appliquez supabase/migration_v2.sql et migration_v6.sql.`,
      );
    }
    throw new Error(error.message);
  }

  revalidatePath("/adash");
  redirect(`/adash/schools/${data.id}`);
}

export async function updateSchoolFeatures(
  schoolId: string,
  features: SchoolFeatures,
) {
  await requireRole(["super_admin"]);
  if (!schoolId) throw new Error("École requise");
  const admin = createAdminClient();
  // Fusion avec l'existant : `features` porte aussi les langues de l'école
  // (réglées à part). Écrire l'objet tel que l'écran l'a chargé effacerait
  // un changement de langue fait entre-temps.
  const { data: current } = await admin
    .from("schools")
    .select("features")
    .eq("id", schoolId)
    .maybeSingle();
  const booleans = Object.fromEntries(
    Object.entries(features).filter(([, v]) => typeof v === "boolean"),
  );
  const merged = {
    ...(((current as any)?.features ?? {}) as Record<string, unknown>),
    ...booleans,
  };
  const { error } = await admin
    .from("schools")
    .update({ features: merged })
    .eq("id", schoolId);
  if (error) {
    if (error.message?.toLowerCase().includes("does not exist")) {
      throw new Error(
        "Colonne « features » manquante. Appliquez supabase/migration_v2.sql puis migration_v6.sql.",
      );
    }
    throw new Error(error.message);
  }
  revalidatePath(`/adash/schools/${schoolId}`);
}

export async function setSchoolActive(schoolId: string, active: boolean) {
  await requireRole(["super_admin"]);
  if (!schoolId) throw new Error("École requise");
  const admin = createAdminClient();
  const { error } = await admin
    .from("schools")
    .update({ is_active: active })
    .eq("id", schoolId);
  if (error) {
    if (error.message?.toLowerCase().includes("does not exist")) {
      throw new Error(
        "Colonne « is_active » manquante. Appliquez supabase/migration_v6.sql.",
      );
    }
    throw new Error(error.message);
  }
  revalidatePath(`/adash/schools/${schoolId}`);
  revalidatePath("/adash");
}

// ─── ORPHAN DIRECTORS ────────────────────────────────────────────────────────
export async function reassignDirector(profileId: string, schoolId: string) {
  await requireRole(["super_admin"]);
  if (!profileId || !schoolId) throw new Error("Champs requis");
  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({ school_id: schoolId })
    .eq("id", profileId)
    .eq("role", "director");
  if (error) throw new Error(error.message);
  revalidatePath("/adash");
  revalidatePath(`/adash/schools/${schoolId}`);
}

export async function deleteOrphanDirector(profileId: string) {
  await requireRole(["super_admin"]);
  if (!profileId) throw new Error("Profil requis");
  const admin = createAdminClient();

  // Sanity-check: only allow deleting directors with no school assigned.
  const { data: target } = await admin
    .from("profiles")
    .select("id, role, school_id")
    .eq("id", profileId)
    .maybeSingle();
  if (!target) throw new Error("Profil introuvable");
  if (target.role !== "director") throw new Error("Seuls les directeurs orphelins peuvent être supprimés ici");
  if (target.school_id) throw new Error("Ce directeur est rattaché à une école — réassignez plutôt");

  const { error: authErr } = await admin.auth.admin.deleteUser(profileId);
  if (authErr) throw new Error(authErr.message);
  // Profile row cascades via auth.users ON DELETE CASCADE.
  revalidatePath("/adash");
}

/**
 * Émet un code d'activation pour un futur directeur. Ne crée aucun compte.
 *
 * Le compte naît à la première connexion, quand le directeur choisit son
 * propre mot de passe (voir `actions/redeem.ts`). Auparavant le super-admin
 * choisissait ce mot de passe et le transmettait : il connaissait donc
 * l'accès de son client, le secret circulait par message ou par oral, et
 * rien n'obligeait le directeur à le changer.
 *
 * L'email est saisi ici et porté par le code : c'est lui qui servira pour
 * « mot de passe oublié ». Une faute de frappe se corrige depuis la page
 * Comptes de la console, tant que le code n'a pas été utilisé.
 */
export async function createDirector(
  formData: FormData,
): Promise<ActionResult<{ code: string; email: string }>> {
  try {
    await requireRole(["super_admin"]);

    const schoolId = String(formData.get("school_id") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const fullName =
      String(formData.get("full_name") ?? "").trim() || email.split("@")[0];

    if (!schoolId) return actionError("École requise.", "validate");
    if (!email.includes("@")) return actionError("Email invalide.", "validate");

    const admin = createAdminClient();

    // Un seul code ouvert par école et par adresse : réémettre invalide le
    // précédent, sinon deux bouts de papier restent valables.
    await admin
      .from("director_codes")
      .update({ used_at: new Date().toISOString() })
      .eq("school_id", schoolId)
      .eq("email", email)
      .is("used_at", null);

    let lastErr = "";
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateCode(7);
      const { error } = await admin.from("director_codes").insert({
        code,
        school_id: schoolId,
        email,
        full_name: fullName,
      });
      if (!error) {
        revalidatePath(`/adash/schools/${schoolId}`);
        return { ok: true, code, email };
      }
      if (error.message?.toLowerCase().includes("could not find the table")) {
        return actionError(
          "Table director_codes absente : appliquez supabase/migration_v16.sql.",
          "schema",
        );
      }
      lastErr = error.message;
    }
    return actionError(
      `Impossible de générer un code unique : ${lastErr}`,
      "insert_code",
    );
  } catch (err) {
    return actionCatch(err, "createDirector");
  }
}

export async function deleteSchool(schoolId: string) {
  await requireRole(["super_admin"]);
  if (!schoolId) throw new Error("École requise");
  const admin = createAdminClient();

  // Best-effort: purge storage objects under this school's folder in both
  // public buckets so nothing is left dangling. Failures here are non-fatal —
  // the DB cascade is the source of truth.
  for (const bucket of ["avatars", "photos"] as const) {
    try {
      const { data: files } = await admin.storage.from(bucket).list(schoolId, {
        limit: 1000,
      });
      if (files && files.length > 0) {
        const paths = files.map((f) => `${schoolId}/${f.name}`);
        await admin.storage.from(bucket).remove(paths);
      }
    } catch {
      // ignore — DB cascade still removes the rows that referenced them
    }
  }

  // All school-scoped tables have `school_id` FK with ON DELETE CASCADE
  // (schools.sql + migrations v2/v3/v4/v5): students, classes, schedules,
  // payments, messages, homework, absences, canteen_menus, exams, remedials,
  // photos, student_codes. profiles.school_id is ON DELETE SET NULL so
  // directors survive as orphans (visible on /admin to reassign or delete).
  const { error } = await admin.from("schools").delete().eq("id", schoolId);
  if (error) throw new Error(error.message);
  revalidatePath("/adash");
}
