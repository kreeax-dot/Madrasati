"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceRoleKey } from "@/lib/supabase/admin";
import { requireRole, requireSuperAdmin } from "@/lib/auth";
import { generateCode } from "@/lib/codes";
import {
  actionCatch,
  actionError,
  type ActionResult,
} from "@/lib/action-result";

/**
 * Gestion des enseignants, côté directeur.
 *
 * CE QUI APPARTIENT À QUI
 *
 *   • Le super-admin accorde les ÉCOLES (`teacher_schools`) : c'est lui qui
 *     décide qu'un vacataire exerce dans deux établissements.
 *   • Le directeur distribue les CLASSES et les MATIÈRES de son école
 *     (`teacher_assignments`), et lui seul.
 *
 * Un directeur qui pourrait accorder une école s'offrirait l'enseignant
 * d'un confrère ; un super-admin qui distribuerait des classes ferait un
 * travail qu'il ne peut pas connaître. La frontière est là.
 */

function writer() {
  if (hasServiceRoleKey()) {
    try {
      return createAdminClient();
    } catch (err) {
      console.warn("[teachers] client admin indisponible :", err);
    }
  }
  return createClient();
}

async function directorSchool() {
  const { profile } = await requireRole(["director"]);
  if (!profile.school_id) throw new Error("Aucune école assignée");
  return { schoolId: profile.school_id, profile };
}

export type TeacherRow = {
  id: string;
  full_name: string;
  email: string;
  /** Classe × matière, dans CETTE école. */
  assignments: { id: string; class_id: string; subject: string }[];
};

/**
 * Crée un accès enseignant : un code à usage unique, rien d'autre.
 *
 * Le compte naît à la première connexion, quand l'enseignant choisit son
 * mot de passe — même mécanisme que les élèves, les parents et les
 * directeurs. Les classes se distribuent ensuite, une fois le compte né :
 * on ne peut pas affecter quelqu'un qui n'existe pas encore.
 */
export async function createTeacher(
  formData: FormData,
): Promise<ActionResult<{ code: string; email: string; fullName: string }>> {
  try {
    const { schoolId } = await directorSchool();

    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const fullName = String(formData.get("full_name") ?? "").trim();

    if (!fullName) return actionError("Nom requis.", "validate");
    if (!email.includes("@")) return actionError("Email invalide.", "validate");

    const admin = writer();

    // Un code enseignant ne doit JAMAIS viser un compte existant : l'adresse
    // est saisie par le directeur, qui détient aussi le code. Il pourrait
    // sinon changer le mot de passe de n'importe qui. Une seconde école pour
    // un enseignant déjà inscrit s'accorde depuis la console.
    const { data: taken } = await admin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .limit(1);
    if (((taken as any[]) ?? []).length > 0) {
      return actionError(
        "Cette adresse a déjà un compte. Pour un enseignant d'une autre école, contactez l'administrateur.",
        "email_taken",
      );
    }

    // Un seul code ouvert par école et par adresse : réémettre invalide le
    // précédent, sinon deux papiers restent valables en même temps.
    await admin
      .from("teacher_codes")
      .update({ used_at: new Date().toISOString() })
      .eq("school_id", schoolId)
      .eq("email", email)
      .is("used_at", null);

    let lastErr = "";
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateCode(7);
      const { error } = await admin.from("teacher_codes").insert({
        code,
        school_id: schoolId,
        email,
        full_name: fullName,
      });
      if (!error) {
        revalidatePath("/teachers");
        return { ok: true, code, email, fullName };
      }
      if (error.message?.toLowerCase().includes("could not find the table")) {
        return actionError(
          "Table teacher_codes absente : appliquez supabase/migration_v21.sql.",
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
    return actionCatch(err, "createTeacher");
  }
}

/**
 * Remplace les affectations d'un enseignant DANS CETTE ÉCOLE.
 *
 * Remplacer plutôt qu'ajouter : l'écran montre l'état voulu, et retirer une
 * classe doit être aussi simple que l'ajouter. Les affectations de ses
 * autres écoles ne sont pas touchées — elles ne regardent pas ce directeur.
 */
export async function setTeacherAssignments(
  teacherId: string,
  pairs: { classId: string; subject: string }[],
): Promise<ActionResult<{ count: number }>> {
  try {
    const { schoolId } = await directorSchool();
    if (!teacherId) return actionError("Enseignant requis.", "validate");

    const admin = writer();

    // L'enseignant doit exister, être un enseignant, et être habilité ici.
    const { data: prof } = await admin
      .from("profiles")
      .select("id, role")
      .eq("id", teacherId)
      .maybeSingle();
    if (!prof || (prof as any).role !== "teacher") {
      return actionError("Compte enseignant introuvable.", "lookup");
    }
    const { data: allowed } = await admin
      .from("teacher_schools")
      .select("id")
      .eq("teacher_id", teacherId)
      .eq("school_id", schoolId)
      .maybeSingle();
    if (!allowed) {
      return actionError(
        "Cet enseignant n'est pas habilité dans votre école.",
        "not_allowed",
      );
    }

    // Les classes doivent être les nôtres : un identifiant venu d'un
    // formulaire périmé ne doit pas ouvrir une classe d'un autre
    // établissement.
    const classIds = Array.from(new Set(pairs.map((p) => p.classId))).filter(
      Boolean,
    );
    if (classIds.length > 0) {
      const { data: mine } = await admin
        .from("classes")
        .select("id")
        .eq("school_id", schoolId)
        .in("id", classIds);
      const ok = new Set(((mine as any[]) ?? []).map((c) => c.id as string));
      if (classIds.some((id) => !ok.has(id))) {
        return actionError("Classe inconnue dans cette école.", "validate");
      }
    }

    const { error: delErr } = await admin
      .from("teacher_assignments")
      .delete()
      .eq("teacher_id", teacherId)
      .eq("school_id", schoolId);
    if (delErr) return actionError(delErr.message, "clear");

    const seen = new Set<string>();
    const rows = pairs
      .map((p) => ({
        classId: p.classId,
        subject: String(p.subject ?? "").trim(),
      }))
      .filter((p) => {
        if (!p.classId || !p.subject) return false;
        const key = `${p.classId}|${p.subject.toLowerCase()}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((p) => ({
        teacher_id: teacherId,
        school_id: schoolId,
        class_id: p.classId,
        subject: p.subject,
      }));

    if (rows.length > 0) {
      const { error } = await admin.from("teacher_assignments").insert(rows);
      if (error) return actionError(error.message, "insert");
    }

    revalidatePath("/teachers");
    revalidatePath(`/teachers/${teacherId}`);
    return { ok: true, count: rows.length };
  } catch (err) {
    return actionCatch(err, "setTeacherAssignments");
  }
}

/**
 * Retire toutes les affectations d'un enseignant dans cette école.
 *
 * On ne supprime pas le compte : il peut exercer ailleurs, et un compte
 * effacé emporterait avec lui les notes et les appels dont il est l'auteur.
 * Sans affectation, il n'a plus aucun droit ici — c'est l'équivalent exact
 * d'un retrait, sans perte d'histoire.
 */
export async function revokeTeacher(
  teacherId: string,
): Promise<ActionResult> {
  try {
    const { schoolId } = await directorSchool();
    if (!teacherId) return actionError("Enseignant requis.", "validate");

    const admin = writer();
    const { error } = await admin
      .from("teacher_assignments")
      .delete()
      .eq("teacher_id", teacherId)
      .eq("school_id", schoolId);
    if (error) return actionError(error.message, "delete");

    revalidatePath("/teachers");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "revokeTeacher");
  }
}

/**
 * Change l'école active d'un enseignant qui en sert plusieurs.
 *
 * `profiles.school_id` est protégé par le déclencheur anti-escalade de la
 * v5 : seule la clé de service peut l'écrire. D'où le passage par une
 * action serveur plutôt qu'une mise à jour depuis le navigateur.
 */
export async function switchTeacherSchool(
  schoolId: string,
): Promise<ActionResult> {
  try {
    const { profile } = await requireRole(["teacher"]);
    if (!schoolId) return actionError("École requise.", "validate");

    const admin = writer();
    const { data: allowed } = await admin
      .from("teacher_schools")
      .select("id")
      .eq("teacher_id", profile.id)
      .eq("school_id", schoolId)
      .maybeSingle();
    if (!allowed) {
      return actionError("Vous n'exercez pas dans cette école.", "not_allowed");
    }

    const { error } = await admin
      .from("profiles")
      .update({ school_id: schoolId })
      .eq("id", profile.id);
    if (error) return actionError(error.message, "update");

    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "switchTeacherSchool");
  }
}

/**
 * Super-admin : autorise ou retire une école à un enseignant.
 *
 * Retirer une école efface aussi ses classes dans cette école, et déplace son
 * école active si c'était celle-là.
 */
export async function setTeacherSchool(
  teacherId: string,
  schoolId: string,
  granted: boolean,
): Promise<ActionResult> {
  try {
    await requireSuperAdmin();
    if (!teacherId || !schoolId) return actionError("Champs requis.", "validate");

    const admin = createAdminClient();
    const { data: prof } = await admin
      .from("profiles")
      .select("role, school_id")
      .eq("id", teacherId)
      .maybeSingle();
    if (!prof || (prof as any).role !== "teacher") {
      return actionError("Compte enseignant introuvable.", "lookup");
    }

    if (granted) {
      const { error } = await admin
        .from("teacher_schools")
        .upsert(
          { teacher_id: teacherId, school_id: schoolId },
          { onConflict: "teacher_id,school_id" },
        );
      if (error) return actionError(error.message, "grant");
    } else {
      for (const table of ["teacher_assignments", "teacher_schools"]) {
        const { error } = await admin
          .from(table)
          .delete()
          .eq("teacher_id", teacherId)
          .eq("school_id", schoolId);
        if (error) return actionError(error.message, "remove");
      }
    }

    // L'école active doit toujours être une école autorisée.
    const { data: links } = await admin
      .from("teacher_schools")
      .select("school_id")
      .eq("teacher_id", teacherId);
    const ids = ((links as any[]) ?? []).map((l) => l.school_id as string);
    const current = (prof as any).school_id as string | null;
    if (!current || !ids.includes(current)) {
      const { error } = await admin
        .from("profiles")
        .update({ school_id: ids[0] ?? null })
        .eq("id", teacherId);
      if (error) return actionError(error.message, "active_school");
    }

    revalidatePath("/adash/teachers");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "setTeacherSchool");
  }
}
