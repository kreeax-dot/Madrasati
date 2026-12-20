"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceRoleKey } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { generateCode } from "@/lib/codes";
import { getStaffScope, type StaffScope } from "@/lib/teaching";
import { logActivity } from "@/lib/activity";
import { classFamilyAccounts, familyAccounts, pushToProfiles, schoolAccounts } from "@/lib/push";
import { algiersNow } from "@/lib/week";
import {
  actionCatch,
  actionError,
  type ActionErr,
  type ActionResult,
} from "@/lib/action-result";

/**
 * Returns the best available writer client for a director-side action.
 *
 * If the SUPABASE_SERVICE_ROLE_KEY env var is configured (recommended), we
 * use the admin client — which bypasses RLS and immunises director writes
 * against any RLS / current_school_id drift. Role + school have already
 * been verified by `requireRole + getSchoolId` upstream of every caller.
 *
 * If the key is missing, we fall back to the user-scoped client so writes
 * still work via the RLS policies (defense in depth). Better than crashing
 * with "SUPABASE_SERVICE_ROLE_KEY is missing".
 */
function adminWriter() {
  if (hasServiceRoleKey()) {
    try {
      return createAdminClient();
    } catch (err) {
      console.warn(
        "[adminWriter] admin client construction failed, falling back to user client:",
        err,
      );
    }
  }
  return createClient();
}

// ─── CLASSES ──────────────────────────────────────────────────────────────────
export async function createClass(formData: FormData): Promise<ActionResult> {
  try {
    const schoolId = await getSchoolId();

    const name = String(formData.get("name") ?? "").trim();
    const level = String(formData.get("level") ?? "").trim() || null;
    if (!name) return actionError("Nom requis", "validate");

    const { error } = await adminWriter()
      .from("classes")
      .insert({ school_id: schoolId, name, level });
    if (error) return actionError(error.message, "insert");

    revalidatePath("/classes");
    revalidatePath("/students");
    // Navigation is the caller's job — redirect() throws by design and
    // would be swallowed by the catch below.
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "createClass");
  }
}

export async function deleteClass(classId: string): Promise<ActionResult> {
  try {
    const schoolId = await getSchoolId();
    const admin = adminWriter();

    // Unassign students from the class so they are not lost (class_id is ON DELETE
    // SET NULL via FK, but we do it explicitly to keep things obvious + revalidate).
    const { error: unassignErr } = await admin
      .from("students")
      .update({ class_id: null })
      .eq("class_id", classId)
      .eq("school_id", schoolId);
    if (unassignErr) {
      return actionError(
        `Impossible de détacher les élèves : ${unassignErr.message}`,
        "unassign_students",
      );
    }

    // schedules / homework / exams cascade via FK on delete.
    const { error } = await admin
      .from("classes")
      .delete()
      .eq("id", classId)
      .eq("school_id", schoolId);
    if (error) {
      return actionError(`Suppression refusée : ${error.message}`, "delete");
    }

    revalidatePath("/classes");
    revalidatePath("/students");
    revalidatePath("/schedule");
    revalidatePath("/homework");
    revalidatePath("/exams");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "deleteClass");
  }
}

async function getSchoolId() {
  const { profile } = await requireRole(["director"]);
  if (!profile.school_id) throw new Error("Aucune école assignée");
  return profile.school_id;
}

/**
 * Contexte des actions PARTAGÉES avec les enseignants : l'appel, les notes,
 * les devoirs, les examens.
 *
 * Toutes les autres actions de ce fichier gardent `getSchoolId()`, qui
 * n'admet que le directeur. C'est volontairement l'inverse d'un réglage
 * central : une action devient accessible à un enseignant parce qu'on l'a
 * écrit ici, jamais par défaut.
 *
 * Le périmètre est revérifié CÔTÉ SERVEUR à chaque écriture, même si
 * l'interface ne propose déjà que ses classes : les écritures passent par la
 * clé de service, qui contourne la RLS — ici, la garde, c'est nous.
 */
async function getStaffContext(): Promise<{
  profile: { id: string; full_name: string };
  schoolId: string;
  scope: StaffScope;
}> {
  const { profile } = await requireRole(["director", "teacher"]);
  if (!profile.school_id) throw new Error("Aucune école assignée");
  const scope = await getStaffScope();
  if (!scope) throw new Error("Aucun périmètre d'enseignement");
  return {
    profile: { id: profile.id, full_name: profile.full_name },
    schoolId: profile.school_id,
    scope,
  };
}

/** Le refus type, formulé pour un enseignant qui tape à côté. */
function outOfScope(what: string): ActionErr {
  return actionError(
    `${what} ne fait pas partie de vos classes.`,
    "out_of_scope",
  );
}

/** Nom d'une classe, pour écrire une ligne de journal lisible. */
async function classLabel(classId: string): Promise<string> {
  const { data } = await adminWriter()
    .from("classes")
    .select("name")
    .eq("id", classId)
    .maybeSingle();
  return ((data as any)?.name as string) ?? "une classe";
}

// ─── STUDENTS ─────────────────────────────────────────────────────────────────
/**
 * createStudent — fully decoupled from the avatar pipeline.
 *
 * Contract:
 *   - Phase 1 inserts the student row with ONLY the columns that have
 *     always existed (school_id, full_name, class_id, date_of_birth).
 *   - Phase 2 inserts the signup code (separate table).
 *   - Phase 3 (best-effort) uploads the avatar and UPDATEs the student.
 *     If the avatar_url column doesn't exist (PGRST204), if the upload
 *     fails, if storage isn't configured — none of that can prevent
 *     student creation. We log and move on.
 *
 * Action never throws — always returns a discriminated result.
 */
export type CreateStudentResult =
  | {
      ok: true;
      studentId: string;
      fullName: string;
      code: string;
      /** Renseigné quand l'élève a été rattaché à une fratrie. */
      linkedTo?: { name: string; parentAlreadyLinked: boolean };
    }
  | {
      ok: false;
      error: string;
      step: string;
      details?: Record<string, unknown>;
    };

export async function createStudent(
  formData: FormData,
): Promise<CreateStudentResult> {
  let step = "init";
  try {
    step = "auth";
    const { profile } = await requireRole(["director"]);
    if (!profile.school_id) {
      return {
        ok: false,
        error: "Votre compte n'est associé à aucune école.",
        step,
        details: { profileId: profile.id, role: profile.role },
      };
    }
    const schoolId = profile.school_id;

    step = "parse";
    const firstName = String(formData.get("first_name") ?? "").trim();
    const lastName = String(formData.get("last_name") ?? "").trim();
    const fullName = `${firstName} ${lastName}`.trim();
    const dob = String(formData.get("date_of_birth") ?? "") || null;
    const classId = String(formData.get("class_id") ?? "") || null;
    const siblingOf = String(formData.get("sibling_of") ?? "") || null;
    if (!fullName) {
      return { ok: false, error: "Nom requis", step };
    }

    step = "client";
    const supabase = createClient();

    /**
     * Rattachement à une fratrie.
     *
     * Une famille a un seul compte parent, quel que soit le nombre
     * d'enfants. Quand le directeur inscrit le second enfant en le
     * désignant comme frère ou sœur du premier, on recopie simplement le
     * `parent_id` : si les parents ont déjà leur compte, le nouvel enfant y
     * apparaît immédiatement, sans second code ni seconde inscription.
     *
     * La lecture est bornée à l'école du directeur — désigner un élève
     * d'un autre établissement n'aurait aucun sens et ouvrirait une fuite.
     */
    let siblingParentId: string | null = null;
    let linkedTo: { name: string; parentAlreadyLinked: boolean } | undefined;
    if (siblingOf) {
      const { data: sibling } = await supabase
        .from("students")
        .select("id, full_name, parent_id")
        .eq("id", siblingOf)
        .eq("school_id", schoolId)
        .maybeSingle();
      if (!sibling) {
        return {
          ok: false,
          error: "Le frère ou la sœur indiqué·e est introuvable dans l'école.",
          step: "sibling",
        };
      }
      siblingParentId = ((sibling as any).parent_id as string | null) ?? null;
      linkedTo = {
        name: (sibling as any).full_name as string,
        parentAlreadyLinked: Boolean(siblingParentId),
      };
    }

    // ─── PHASE 1 — insert with always-present columns only ──────────────
    step = "insert_student";
    const insertPayload: Record<string, unknown> = {
      school_id: schoolId,
      full_name: fullName,
      class_id: classId,
      date_of_birth: dob,
    };
    if (siblingParentId) insertPayload.parent_id = siblingParentId;
    console.log("[createStudent] inserting:", insertPayload);

    const { data: student, error: insertError } = await supabase
      .from("students")
      .insert(insertPayload)
      .select("id, school_id, full_name")
      .single();

    if (insertError) {
      console.error("[createStudent] INSERT FAILED", {
        message: insertError.message,
        code: (insertError as any).code,
        details: (insertError as any).details,
        hint: (insertError as any).hint,
        payload: insertPayload,
      });
      return {
        ok: false,
        error: insertError.message,
        step,
        details: {
          code: (insertError as any).code,
          hint: (insertError as any).hint,
          pgDetails: (insertError as any).details,
          payload: insertPayload,
        },
      };
    }
    if (!student) {
      return {
        ok: false,
        error: "Insertion renvoyée sans données.",
        step,
        details: { payload: insertPayload },
      };
    }

    // ─── PHASE 2 — signup code (atomic: roll back student on hard failure) ─
    step = "insert_code";
    let code = "";
    let lastCodeErr: any = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      code = generateCode(7);
      const { error: codeErr } = await supabase.from("student_codes").insert({
        code,
        student_id: student.id,
        school_id: schoolId,
      });
      if (!codeErr) {
        lastCodeErr = null;
        break;
      }
      lastCodeErr = codeErr;

      // Unique-collision errors (23505) are recoverable — just regenerate.
      // Everything else (table missing, RLS refusal, …) is unrecoverable
      // and we should roll back the student row immediately.
      const pgCode = (codeErr as any).code;
      const isCollision = pgCode === "23505";
      if (!isCollision || attempt === 4) {
        console.error("[createStudent] student_codes insert failed", {
          pgCode,
          message: codeErr.message,
          hint: (codeErr as any).hint,
          attempt,
        });

        // Atomic rollback: delete the student we just created so the
        // director doesn't end up with an orphan row in the list.
        const { error: rollbackErr } = await supabase
          .from("students")
          .delete()
          .eq("id", student.id);
        if (rollbackErr) {
          console.warn(
            "[createStudent] rollback delete failed — manual cleanup may be needed:",
            rollbackErr.message,
            "studentId=" + student.id,
          );
        }

        revalidatePath("/students");
        revalidatePath("/dashboard");

        const isMissingTable = pgCode === "PGRST205";
        return {
          ok: false,
          error: isMissingTable
            ? "Table student_codes manquante. Appliquez supabase/migration_v9.sql dans Supabase."
            : `Code non généré : ${codeErr.message}`,
          step,
          details: {
            code: pgCode,
            hint: (codeErr as any).hint,
            rolledBack: !rollbackErr,
            previousStudentId: student.id,
          },
        };
      }
    }
    if (lastCodeErr) {
      // Defensive — shouldn't happen because the loop returns on hard errors.
      console.error("[createStudent] unexpected code state", lastCodeErr);
    }

    // ─── PHASE 3 — avatar (best-effort, NEVER fatal) ────────────────────
    step = "sibling_links";
    // Le `parent_id` recopié couvre le premier parent ; les éventuels autres
    // vivent dans `student_parents`. On reprend TOUS les liens de la
    // fratrie, sinon le second parent ne verrait pas le nouvel enfant.
    if (siblingOf) {
      const { data: links } = await supabase
        .from("student_parents")
        .select("parent_id")
        .eq("student_id", siblingOf);
      const rows = (links ?? []).map((l: any) => ({
        student_id: student.id,
        parent_id: l.parent_id,
      }));
      if (rows.length > 0) {
        await supabase
          .from("student_parents")
          .upsert(rows, { onConflict: "student_id,parent_id" });
      } else if (siblingParentId) {
        // v18 pas encore appliquée : au moins le premier parent.
        await supabase
          .from("student_parents")
          .upsert(
            { student_id: student.id, parent_id: siblingParentId },
            { onConflict: "student_id,parent_id" },
          );
      }
    }

    step = "avatar";
    await maybeAttachAvatar(supabase, schoolId, student.id, formData);

    step = "revalidate";
    revalidatePath("/students");
    revalidatePath("/dashboard");

    return {
      ok: true,
      studentId: student.id,
      fullName: (student as any).full_name as string,
      code,
      linkedTo,
    };
  } catch (err: any) {
    console.error("[createStudent] UNCAUGHT", {
      step,
      message: err?.message,
      stack: err?.stack,
      raw: err,
    });
    return {
      ok: false,
      error: err?.message ?? "Erreur inconnue",
      step,
      details: { stack: err?.stack },
    };
  }
}

/**
 * Best-effort avatar attachment. NEVER throws.
 *
 *   1. If no file was picked → return immediately.
 *   2. Upload to storage. Failure → log + return.
 *   3. UPDATE the student row with `avatar_url`. If the column is missing
 *      (PGRST204 — schema not migrated yet) → log a hint that
 *      migration_v8.sql needs to be applied; otherwise log the message.
 */
/**
 * Permanently delete a student. Cascades through every school-scoped
 * child table (payments, absences, homework class link… all set up via
 * FK on delete cascade), and also deletes the linked auth user if one
 * exists so the family loses login access at the same time.
 *
 * Director-scoped: the deleted student must belong to the caller's
 * school — enforced by the explicit `eq("school_id", schoolId)` filter.
 */
export type DeleteStudentResult =
  | { ok: true }
  | { ok: false; error: string; step: string };

export async function deleteStudent(
  studentId: string,
): Promise<DeleteStudentResult> {
  let step = "init";
  try {
    step = "auth";
    const schoolId = await getSchoolId();
    if (!studentId) {
      return { ok: false, error: "Élève requis.", step };
    }

    const admin = adminWriter();

    step = "load_student";
    const { data: student } = await admin
      .from("students")
      .select("id, school_id")
      .eq("id", studentId)
      .maybeSingle();
    if (!student) {
      return { ok: false, error: "Élève introuvable.", step };
    }
    if ((student as any).school_id !== schoolId) {
      return { ok: false, error: "Élève hors de votre école.", step };
    }

    step = "find_linked_profile";
    const { data: profile } = await admin
      .from("profiles")
      .select("id")
      .eq("student_id", studentId)
      .maybeSingle();

    step = "delete_student_row";
    const { error: delErr } = await admin
      .from("students")
      .delete()
      .eq("id", studentId)
      .eq("school_id", schoolId);
    if (delErr) {
      return { ok: false, error: delErr.message, step };
    }

    // Best-effort: also delete the linked auth user so the family loses
    // login access. If this fails (e.g. service-role key missing) the
    // student record is already gone, so we still return ok.
    if (profile && (profile as any).id) {
      step = "delete_auth_user";
      try {
        await admin.auth.admin.deleteUser((profile as any).id);
      } catch (err: any) {
        console.warn(
          "[deleteStudent] auth.deleteUser failed (non-fatal):",
          err?.message ?? err,
        );
      }
    }

    revalidatePath("/students");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err: any) {
    console.error("[deleteStudent] UNCAUGHT", {
      step,
      message: err?.message,
      stack: err?.stack,
    });
    return {
      ok: false,
      error: err?.message ?? "Erreur inconnue",
      step,
    };
  }
}

/**
 * Disable a student's account. Sets `students.is_active = false` and
 * bans the linked auth user for one year. Data is preserved.
 */
export async function setStudentEnabled(
  studentId: string,
  enabled: boolean,
): Promise<DeleteStudentResult> {
  let step = "init";
  try {
    step = "auth";
    const schoolId = await getSchoolId();
    if (!studentId) {
      return { ok: false, error: "Élève requis.", step };
    }

    const admin = adminWriter();

    step = "verify_scope";
    const { data: student } = await admin
      .from("students")
      .select("id, school_id")
      .eq("id", studentId)
      .maybeSingle();
    if (!student) return { ok: false, error: "Élève introuvable.", step };
    if ((student as any).school_id !== schoolId) {
      return { ok: false, error: "Élève hors de votre école.", step };
    }

    step = "update_is_active";
    const { error: upErr } = await admin
      .from("students")
      .update({ is_active: enabled })
      .eq("id", studentId);
    if (upErr) {
      if ((upErr as any).code === "PGRST204") {
        return {
          ok: false,
          error:
            "Colonne is_active manquante. Appliquez supabase/migration_v11.sql.",
          step,
        };
      }
      return { ok: false, error: upErr.message, step };
    }

    step = "ban_user";
    const { data: linked } = await admin
      .from("profiles")
      .select("id")
      .eq("student_id", studentId)
      .maybeSingle();
    if (linked && (linked as any).id) {
      try {
        await admin.auth.admin.updateUserById((linked as any).id, {
          ban_duration: enabled ? "none" : "8760h",
        });
      } catch (err: any) {
        console.warn(
          "[setStudentEnabled] ban update failed (non-fatal):",
          err?.message ?? err,
        );
      }
    }

    revalidatePath("/students");
    revalidatePath(`/students/${studentId}`);
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err: any) {
    console.error("[setStudentEnabled] UNCAUGHT", {
      step,
      message: err?.message,
      stack: err?.stack,
    });
    return {
      ok: false,
      error: err?.message ?? "Erreur inconnue",
      step,
    };
  }
}

async function maybeAttachAvatar(
  supabase: ReturnType<typeof createClient>,
  schoolId: string,
  studentId: string,
  formData: FormData,
): Promise<void> {
  const avatarFile = formData.get("avatar") as File | null;
  if (
    !avatarFile ||
    typeof avatarFile !== "object" ||
    !("size" in avatarFile) ||
    avatarFile.size === 0
  ) {
    return;
  }

  let url: string;
  try {
    url = await uploadToBucket(supabase, "avatars", schoolId, avatarFile);
  } catch (err: any) {
    console.warn(
      "[createStudent] avatar upload failed (non-fatal):",
      err?.message ?? err,
    );
    return;
  }

  const { error } = await supabase
    .from("students")
    .update({ avatar_url: url })
    .eq("id", studentId);
  if (error) {
    if ((error as any).code === "PGRST204") {
      console.warn(
        "[createStudent] students.avatar_url column missing. Apply supabase/migration_v8.sql in Supabase to enable student photos. The student row itself was created successfully.",
      );
    } else {
      console.warn(
        "[createStudent] avatar UPDATE failed (non-fatal):",
        error.message,
      );
    }
  }
}

export async function regenerateStudentCode(
  studentId: string,
): Promise<ActionResult<{ code: string }>> {
  try {
    const schoolId = await getSchoolId();
    const admin = adminWriter();

    // Invalidate any active codes for this student. Scoped to the school so
    // a director can never touch another tenant's codes.
    await admin
      .from("student_codes")
      .update({ used_at: new Date().toISOString() })
      .eq("student_id", studentId)
      .eq("school_id", schoolId)
      .is("used_at", null);

    let code = "";
    let lastErr = "";
    for (let attempt = 0; attempt < 5; attempt++) {
      code = generateCode(7);
      const { error } = await admin.from("student_codes").insert({
        code,
        student_id: studentId,
        school_id: schoolId,
      });
      if (!error) {
        revalidatePath(`/students/${studentId}`);
        return { ok: true, code };
      }
      lastErr = error.message;
    }
    return actionError(
      `Impossible de générer un code unique : ${lastErr}`,
      "insert_code",
    );
  } catch (err) {
    return actionCatch(err, "regenerateStudentCode");
  }
}

/**
 * Génère un code PARENT à usage unique pour un élève.
 *
 * Le directeur le remet au parent de cet élève ; le parent s'en sert sur
 * l'écran de connexion pour créer son compte et se voir rattacher l'enfant.
 * Un code par enfant : un parent de deux élèves en consomme deux, avec le
 * même email, et se retrouve avec un seul compte et deux enfants.
 */
export async function generateParentCode(
  studentId: string,
): Promise<ActionResult<{ code: string }>> {
  try {
    const schoolId = await getSchoolId();
    const admin = adminWriter();

    // L'élève doit appartenir à l'école du directeur.
    const { data: student } = await admin
      .from("students")
      .select("id")
      .eq("id", studentId)
      .eq("school_id", schoolId)
      .maybeSingle();
    if (!student) return actionError("Élève introuvable", "verify_student");

    // On invalide les codes parents encore ouverts pour cet élève : un seul
    // code valide à la fois, sinon un ancien papier qui traîne reste utilisable.
    const { error: invalidateErr } = await admin
      .from("parent_codes")
      .update({ used_at: new Date().toISOString() })
      .eq("student_id", studentId)
      .eq("school_id", schoolId)
      .is("used_at", null);
    if (invalidateErr) {
      if (invalidateErr.message?.toLowerCase().includes("could not find the table")) {
        return actionError(
          "Migration manquante : appliquez supabase/migration_v13.sql dans Supabase.",
          "missing_migration",
        );
      }
      return actionError(invalidateErr.message, "invalidate_previous");
    }

    let lastErr = "";
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateCode(7);

      // Les codes élève et parent partagent le même alphabet et sont résolus
      // par le même écran : une collision rendrait le code ambigu.
      const { data: clash } = await admin
        .from("student_codes")
        .select("id")
        .eq("code", code)
        .maybeSingle();
      if (clash) continue;

      const { error } = await admin.from("parent_codes").insert({
        code,
        student_id: studentId,
        school_id: schoolId,
      });
      if (!error) {
        revalidatePath(`/students/${studentId}`);
        return { ok: true, code };
      }
      lastErr = error.message;
    }
    return actionError(
      `Impossible de générer un code unique : ${lastErr}`,
      "insert_code",
    );
  } catch (err) {
    return actionCatch(err, "generateParentCode");
  }
}

export async function assignStudentToClass(
  studentId: string,
  classId: string | null,
): Promise<ActionResult> {
  try {
    const schoolId = await getSchoolId();

    // If a class is given it must belong to the caller's school — otherwise a
    // crafted id could move a student into another tenant's class.
    if (classId) {
      const { data: cls } = await adminWriter()
        .from("classes")
        .select("id")
        .eq("id", classId)
        .eq("school_id", schoolId)
        .maybeSingle();
      if (!cls) return actionError("Classe introuvable", "verify_class");
    }

    const { error } = await adminWriter()
      .from("students")
      .update({ class_id: classId })
      .eq("id", studentId)
      .eq("school_id", schoolId);
    if (error) return actionError(error.message, "update");

    revalidatePath("/students");
    revalidatePath(`/students/${studentId}`);
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "assignStudentToClass");
  }
}

// ─── SCHEDULES ────────────────────────────────────────────────────────────────
export async function createSchedule(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const schoolId = await getSchoolId();

    const classId = String(formData.get("class_id") ?? "");
    const day = Number(formData.get("day_of_week") ?? -1);
    const start = String(formData.get("start_time") ?? "");
    const end = String(formData.get("end_time") ?? "");
    const subject = String(formData.get("subject") ?? "").trim();
    const teacher = String(formData.get("teacher") ?? "").trim() || null;
    const room = String(formData.get("room") ?? "").trim() || null;

    if (!classId) return actionError("Classe requise", "validate");
    if (day < 0 || day > 6) return actionError("Jour invalide", "validate");
    if (!start || !end) return actionError("Horaires requis", "validate");
    if (!subject) return actionError("Matière requise", "validate");
    if (end <= start) {
      return actionError("L'heure de fin doit suivre l'heure de début", "validate");
    }

    const { error } = await adminWriter().from("schedules").insert({
      school_id: schoolId,
      class_id: classId,
      day_of_week: day,
      start_time: start,
      end_time: end,
      subject,
      teacher,
      room,
    });
    if (error) return actionError(error.message, "insert");

    revalidatePath("/schedule");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "createSchedule");
  }
}

export async function deleteSchedule(
  scheduleId: string,
): Promise<ActionResult> {
  try {
    const schoolId = await getSchoolId();
    const { error } = await adminWriter()
      .from("schedules")
      .delete()
      .eq("id", scheduleId)
      .eq("school_id", schoolId);
    if (error) return actionError(error.message, "delete");
    revalidatePath("/schedule");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "deleteSchedule");
  }
}

// ─── HOMEWORK (class-based) ───────────────────────────────────────────────────
export async function createHomework(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const { profile, schoolId, scope } = await getStaffContext();

    const classId = String(formData.get("class_id") ?? "");
    const subject = String(formData.get("subject") ?? "").trim();
    const title = String(formData.get("title") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim() || null;
    const dueDate = String(formData.get("due_date") ?? "");

    if (!classId || !subject || !title || !dueDate) {
      return actionError("Champs requis", "validate");
    }
    if (!scope.canWrite(classId, subject)) {
      return outOfScope(`${subject} dans cette classe`);
    }

    const { error } = await adminWriter().from("homework").insert({
      school_id: schoolId,
      class_id: classId,
      subject,
      title,
      description,
      due_date: dueDate,
      created_by: profile.id,
    });
    if (error) return actionError(error.message, "insert");

    await logActivity({
      schoolId,
      actorId: profile.id,
      actorName: profile.full_name,
      action: "homework.create",
      summary: `Devoir « ${title} » — ${subject}, ${await classLabel(classId)}`,
      classId,
      subject,
    });

    // Notification aux familles de la classe (au mieux, ne bloque rien).
    await pushToProfiles(await classFamilyAccounts(classId, schoolId), {
      key: "push.n.homework",
      vars: { subject },
      body: title,
      url: "/homework",
      tag: `homework-${classId}`,
    });

    revalidatePath("/homework");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "createHomework");
  }
}

export async function deleteHomework(id: string): Promise<ActionResult> {
  try {
    const { schoolId, scope } = await getStaffContext();

    // On relit la ligne avant d'effacer : l'identifiant vient du client, et
    // un enseignant ne doit pouvoir retirer que ce qu'il pourrait écrire.
    const { data: row } = await adminWriter()
      .from("homework")
      .select("class_id, subject")
      .eq("id", id)
      .eq("school_id", schoolId)
      .maybeSingle();
    if (!row) return actionError("Devoir introuvable.", "lookup");
    if (!scope.canWrite((row as any).class_id, (row as any).subject)) {
      return outOfScope("Ce devoir");
    }

    const { error } = await adminWriter()
      .from("homework")
      .delete()
      .eq("id", id)
      .eq("school_id", schoolId);
    if (error) return actionError(error.message, "delete");
    revalidatePath("/homework");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "deleteHomework");
  }
}

// ─── ABSENCES ─────────────────────────────────────────────────────────────────
export async function createAbsence(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const { profile, schoolId, scope } = await getStaffContext();

    const studentId = String(formData.get("student_id") ?? "");
    const date = String(formData.get("date") ?? "");
    const reason = String(formData.get("reason") ?? "").trim() || null;
    const justified =
      formData.get("justified") === "on" || formData.get("justified") === "true";

    if (!studentId || !date) return actionError("Champs requis", "validate");

    const { data: target } = await adminWriter()
      .from("students")
      .select("class_id, full_name")
      .eq("id", studentId)
      .eq("school_id", schoolId)
      .maybeSingle();
    if (!target) return actionError("Élève introuvable.", "lookup");
    const targetClass = (target as any).class_id as string | null;
    if (!targetClass || !scope.canWrite(targetClass)) {
      return outOfScope("Cet élève");
    }

    const { error } = await adminWriter().from("absences").insert({
      school_id: schoolId,
      student_id: studentId,
      date,
      reason,
      justified,
    });
    if (error) return actionError(error.message, "insert");

    await logActivity({
      schoolId,
      actorId: profile.id,
      actorName: profile.full_name,
      action: "absence.create",
      summary: `Absence du ${date} — ${(target as any).full_name}`,
      classId: targetClass,
    });

    if (date === algiersNow().iso) {
      const fam = (await familyAccounts([studentId])).get(studentId) ?? [];
      await pushToProfiles(fam, {
        key: justified ? "push.n.absenceJustified" : "push.n.absence",
        vars: { name: String((target as any).full_name ?? "").split(/\s+/)[0] },
        body: await classLabel(targetClass),
        url: "/absences",
        tag: `absence-${studentId}-${date}`,
      });
    }

    revalidatePath("/absences");
    revalidatePath(`/students/${studentId}`);
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "createAbsence");
  }
}

/**
 * Appel de classe : tout le monde en une fois.
 *
 * La saisie élève par élève n'a aucune chance d'être faite tous les jours —
 * avec vingt élèves c'est vingt allers-retours dans un menu déroulant, soit
 * plus d'effort que le cahier papier. L'enseignant coche les absents dans la
 * liste de sa classe et enregistre une fois.
 *
 * L'opération REMPLACE l'appel du jour pour cette classe : on supprime
 * d'abord les absences existantes de ces élèves à cette date, puis on
 * réinsère. Refaire l'appel corrige donc une erreur au lieu de créer des
 * doublons — et c'est le comportement qu'on attend quand on se reprend.
 */
export async function recordAttendance(
  formData: FormData,
): Promise<ActionResult<{ absent: number }>> {
  try {
    const { profile, schoolId, scope } = await getStaffContext();

    const classId = String(formData.get("class_id") ?? "");
    const date = String(formData.get("date") ?? "");
    const absentIds = String(formData.get("absent_ids") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const justifiedIds = new Set(
      String(formData.get("justified_ids") ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    );

    if (!classId || !date) return actionError("Classe et date requises.", "validate");
    // L'appel ne dépend pas de la matière : un enseignant qui a cette classe
    // en face de lui constate les présents, quel que soit le cours.
    if (!scope.canWrite(classId)) return outOfScope("Cette classe");

    const admin = adminWriter();

    // Les élèves concernés, bornés à l'école : l'appel ne doit jamais
    // toucher une classe d'un autre établissement.
    const { data: roster, error: rosterErr } = await admin
      .from("students")
      .select("id, full_name")
      .eq("class_id", classId)
      .eq("school_id", schoolId);
    if (rosterErr) return actionError(rosterErr.message, "roster");

    const rosterIds = (roster ?? []).map((r: any) => r.id as string);
    if (rosterIds.length === 0) {
      return actionError("Cette classe n'a aucun élève.", "roster");
    }

    // Absents déjà notés ce jour-là : ils ont déjà reçu leur notification.
    const { data: before } = await admin
      .from("absences")
      .select("student_id")
      .eq("date", date)
      .in("student_id", rosterIds);
    const alreadyAbsent = new Set(((before as any[]) ?? []).map((a) => a.student_id as string));

    const { error: delErr } = await admin
      .from("absences")
      .delete()
      .eq("date", date)
      .in("student_id", rosterIds);
    if (delErr) return actionError(delErr.message, "clear");

    // On ne garde que des élèves réellement inscrits dans cette classe :
    // un identifiant venu d'un formulaire périmé serait sinon inséré tel quel.
    const rows = absentIds
      .filter((id) => rosterIds.includes(id))
      .map((id) => ({
        school_id: schoolId,
        student_id: id,
        date,
        justified: justifiedIds.has(id),
        reason: justifiedIds.has(id) ? "Justifiée" : null,
      }));

    if (rows.length > 0) {
      const { error: insErr } = await admin.from("absences").insert(rows);
      if (insErr) return actionError(insErr.message, "insert");
    }

    await logActivity({
      schoolId,
      actorId: profile.id,
      actorName: profile.full_name,
      action: "attendance.record",
      summary:
        `Appel du ${date} — ${await classLabel(classId)} : ` +
        (rows.length === 0
          ? "aucun absent"
          : `${rows.length} absent${rows.length > 1 ? "s" : ""}`),
      classId,
    });

    const newlyAbsent = rows
      .map((r) => r.student_id as string)
      .filter((id) => !alreadyAbsent.has(id));
    if (newlyAbsent.length > 0 && date === algiersNow().iso) {
      const fam = await familyAccounts(newlyAbsent);
      const classText = await classLabel(classId);
      const nameOf = new Map<string, string>(
        ((roster as any[]) ?? []).map((r) => [r.id, String(r.full_name ?? "").split(/\s+/)[0]]),
      );
      await Promise.all(
        newlyAbsent.map((sid) =>
          pushToProfiles(fam.get(sid) ?? [], {
            key: justifiedIds.has(sid) ? "push.n.absenceJustified" : "push.n.absence",
            vars: { name: nameOf.get(sid) ?? "" },
            body: classText,
            url: "/absences",
            tag: `absence-${sid}-${date}`,
          }),
        ),
      );
    }

    revalidatePath("/absences");
    revalidatePath("/dashboard");
    return { ok: true, absent: rows.length };
  } catch (err) {
    return actionCatch(err, "recordAttendance");
  }
}

// ─── NOTES ───────────────────────────────────────────────────────────────────

/**
 * Enregistre une évaluation pour toute une classe.
 *
 * Une évaluation = une matière, un trimestre, une nature (interrogation,
 * devoir, composition), un coefficient — et une note par élève. On saisit
 * donc la classe entière d'un coup, comme pour l'appel : note par note dans
 * un formulaire séparé, personne ne le ferait.
 *
 * Un élève sans note saisie est simplement ignoré : absent le jour du
 * devoir, il ne doit pas écoper d'un zéro par omission de l'interface.
 */
export async function saveGrades(
  formData: FormData,
): Promise<ActionResult<{ saved: number }>> {
  try {
    const { profile, schoolId, scope } = await getStaffContext();

    const classId = String(formData.get("class_id") ?? "");
    const subject = String(formData.get("subject") ?? "").trim();
    const term = Number(formData.get("term") ?? 0);
    const kind = String(formData.get("kind") ?? "").trim() || null;
    const gradedOn = String(formData.get("graded_on") ?? "") || null;
    const coefficient = Math.min(
      10,
      Math.max(1, Number(formData.get("coefficient") ?? 1) || 1),
    );

    if (!classId) return actionError("Classe requise.", "validate");
    if (!subject) return actionError("Matière requise.", "validate");
    if (![1, 2, 3].includes(term)) {
      return actionError("Trimestre invalide.", "validate");
    }
    // La matière compte ici : le professeur de mathématiques ne note pas
    // l'arabe de ses propres élèves.
    if (!scope.canWrite(classId, subject)) {
      return outOfScope(`${subject} dans cette classe`);
    }

    const admin = adminWriter();

    const { data: roster, error: rosterErr } = await admin
      .from("students")
      .select("id")
      .eq("class_id", classId)
      .eq("school_id", schoolId);
    if (rosterErr) return actionError(rosterErr.message, "roster");
    const rosterIds = new Set((roster ?? []).map((r: any) => r.id as string));
    if (rosterIds.size === 0) {
      return actionError("Cette classe n'a aucun élève.", "roster");
    }

    const rows: Record<string, unknown>[] = [];
    // `Array.from` plutôt qu'un for-of direct : la cible TypeScript du
    // projet n'autorise pas l'itération d'un FormDataIterator.
    for (const [key, value] of Array.from(formData.entries())) {
      if (!key.startsWith("score_")) continue;
      const studentId = key.slice("score_".length);
      if (!rosterIds.has(studentId)) continue;

      const raw = String(value).trim().replace(",", ".");
      if (raw === "") continue; // pas de note saisie : on n'invente pas un zéro

      const score = Number(raw);
      if (!Number.isFinite(score) || score < 0 || score > 20) {
        return actionError(
          `Note invalide : « ${raw} ». Attendu entre 0 et 20.`,
          "validate",
        );
      }

      rows.push({
        school_id: schoolId,
        student_id: studentId,
        subject,
        term,
        score,
        coefficient,
        kind,
        graded_on: gradedOn,
        created_by: profile.id,
      });
    }

    if (rows.length === 0) {
      return actionError("Aucune note saisie.", "validate");
    }

    const { error } = await admin.from("grades").insert(rows);
    if (error) {
      if (error.message?.toLowerCase().includes("could not find the table")) {
        return actionError(
          "Table grades absente : appliquez supabase/migration_v20.sql.",
          "schema",
        );
      }
      return actionError(error.message, "insert");
    }

    await logActivity({
      schoolId,
      actorId: profile.id,
      actorName: profile.full_name,
      action: "grades.save",
      summary:
        `Notes ${subject} — ${await classLabel(classId)}, ` +
        `trimestre ${term} : ${rows.length} note${rows.length > 1 ? "s" : ""}`,
      classId,
      subject,
    });

    const graded = await familyAccounts(rows.map((r) => String(r.student_id)));
    await pushToProfiles(Array.from(graded.values()).flat(), {
      key: "push.n.grade",
      vars: { subject },
      url: "/grades",
      tag: `grade-${classId}-${subject}`,
    });

    revalidatePath("/grades");
    revalidatePath("/dashboard");
    return { ok: true, saved: rows.length };
  } catch (err) {
    return actionCatch(err, "saveGrades");
  }
}

/** Supprime une note. Le directeur corrige une saisie, il ne la maquille pas. */
export async function deleteGrade(gradeId: string): Promise<ActionResult> {
  try {
    const { schoolId, scope } = await getStaffContext();
    if (!gradeId) return actionError("Note requise.", "validate");

    if (!scope.unlimited) {
      const { data: row } = await adminWriter()
        .from("grades")
        .select("student_id, subject")
        .eq("id", gradeId)
        .eq("school_id", schoolId)
        .maybeSingle();
      if (!row) return actionError("Note introuvable.", "lookup");
      const { data: st } = await adminWriter()
        .from("students")
        .select("class_id")
        .eq("id", (row as any).student_id)
        .maybeSingle();
      const cls = (st as any)?.class_id as string | null;
      if (!cls || !scope.canWrite(cls, (row as any).subject)) {
        return outOfScope("Cette note");
      }
    }

    const { error } = await adminWriter()
      .from("grades")
      .delete()
      .eq("id", gradeId)
      .eq("school_id", schoolId);
    if (error) return actionError(error.message, "delete");
    revalidatePath("/grades");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "deleteGrade");
  }
}

// ─── PAYMENTS ─────────────────────────────────────────────────────────────────
export async function createPayment(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const schoolId = await getSchoolId();

    const studentId = String(formData.get("student_id") ?? "");
    const amount = Number(formData.get("amount") ?? 0);
    const dueDate = String(formData.get("due_date") ?? "");
    const description = String(formData.get("description") ?? "").trim();
    const alreadyPaid =
      formData.get("already_paid") === "on" ||
      formData.get("already_paid") === "true";

    if (!studentId || !amount || !dueDate || !description) {
      return actionError("Champs requis", "validate");
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return actionError("Montant invalide", "validate");
    }

    const row: Record<string, any> = {
      school_id: schoolId,
      student_id: studentId,
      amount,
      due_date: dueDate,
      description,
      status: alreadyPaid ? "paid" : "pending",
    };
    if (alreadyPaid) row.paid_at = new Date().toISOString();

    const { error } = await adminWriter().from("payments").insert(row);
    if (error) return actionError(error.message, "insert");

    revalidatePath("/payments");
    revalidatePath(`/students/${studentId}`);
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "createPayment");
  }
}

/**
 * Génère un échéancier complet d'un coup : une classe (ou toute l'école) ×
 * N mensualités.
 *
 * C'est la différence entre un outil utilisable et un formulaire : à la main,
 * 200 élèves × 9 mois font 1800 saisies. Ici, trois champs.
 *
 * Idempotence : on ne recrée pas une échéance qui existe déjà pour le même
 * élève, le même mois et le même libellé. Un directeur qui relance la
 * génération après avoir ajouté deux élèves ne duplique donc rien.
 */
export async function createPaymentsBulk(
  formData: FormData,
): Promise<
  ActionResult<{ created: number; skipped: number; students: number }>
> {
  try {
    const schoolId = await getSchoolId();
    const admin = adminWriter();

    const scope = String(formData.get("scope") ?? "school"); // "school" | "class"
    const classId = String(formData.get("class_id") ?? "") || null;
    const amount = Number(formData.get("amount") ?? 0);
    const label = String(formData.get("description") ?? "").trim();
    const startMonth = String(formData.get("start_month") ?? ""); // "YYYY-MM"
    const months = Number(formData.get("months") ?? 0);
    const dueDay = Math.min(
      28,
      Math.max(1, Number(formData.get("due_day") ?? 5)),
    );

    if (!label) return actionError("Libellé requis", "validate");
    if (!Number.isFinite(amount) || amount <= 0) {
      return actionError("Montant invalide", "validate");
    }
    if (!/^\d{4}-\d{2}$/.test(startMonth)) {
      return actionError("Mois de départ invalide", "validate");
    }
    if (!Number.isInteger(months) || months < 1 || months > 24) {
      return actionError("Nombre de mensualités invalide (1 à 24)", "validate");
    }
    if (scope === "class" && !classId) {
      return actionError("Classe requise", "validate");
    }

    // ── élèves concernés ────────────────────────────────────────────────
    let q = admin
      .from("students")
      .select("id")
      .eq("school_id", schoolId)
      .order("full_name");
    if (scope === "class" && classId) q = q.eq("class_id", classId);

    const { data: studentsRaw, error: studentsErr } = await q;
    if (studentsErr) return actionError(studentsErr.message, "load_students");

    const studentIds = ((studentsRaw as any[]) ?? []).map((x) => x.id);
    if (studentIds.length === 0) {
      return actionError("Aucun élève dans cette sélection", "no_students");
    }

    // ── échéances à produire ────────────────────────────────────────────
    const [startYear, startMon] = startMonth.split("-").map(Number);
    const rows: Record<string, any>[] = [];
    for (let i = 0; i < months; i++) {
      const d = new Date(Date.UTC(startYear, startMon - 1 + i, dueDay));
      const dueDate = d.toISOString().slice(0, 10);
      const monthLabel = d.toISOString().slice(0, 7);
      const description = months > 1 ? `${label} — ${monthLabel}` : label;
      for (const sid of studentIds) {
        rows.push({
          school_id: schoolId,
          student_id: sid,
          amount,
          due_date: dueDate,
          description,
          status: "pending",
        });
      }
    }

    // ── on écarte ce qui existe déjà ────────────────────────────────────
    const dueDates = Array.from(new Set(rows.map((r) => r.due_date)));
    const { data: existing, error: existingErr } = await admin
      .from("payments")
      .select("student_id, due_date, description")
      .eq("school_id", schoolId)
      .in("due_date", dueDates);
    if (existingErr) return actionError(existingErr.message, "load_existing");

    const seen = new Set(
      ((existing as any[]) ?? []).map(
        (p) => `${p.student_id}|${p.due_date}|${p.description}`,
      ),
    );
    const toInsert = rows.filter(
      (r) => !seen.has(`${r.student_id}|${r.due_date}|${r.description}`),
    );
    const skipped = rows.length - toInsert.length;

    if (toInsert.length === 0) {
      return {
        ok: true,
        created: 0,
        skipped,
        students: studentIds.length,
      };
    }

    // Insertion par paquets : 1800 lignes d'un bloc passent mal, et un échec
    // partiel doit rester lisible.
    const CHUNK = 500;
    let created = 0;
    for (let i = 0; i < toInsert.length; i += CHUNK) {
      const slice = toInsert.slice(i, i + CHUNK);
      const { error } = await admin.from("payments").insert(slice);
      if (error) {
        return actionError(
          `${created} échéance(s) créée(s) puis échec : ${error.message}`,
          "insert",
          { created, failedAt: i },
        );
      }
      created += slice.length;
    }

    revalidatePath("/payments");
    revalidatePath("/dashboard");
    return { ok: true, created, skipped, students: studentIds.length };
  } catch (err) {
    return actionCatch(err, "createPaymentsBulk");
  }
}

/**
 * Encaisse une échéance et lui attribue un NUMÉRO DE REÇU.
 *
 * Le numéro est calculé par la base (`next_receipt_no`) pour qu'un double
 * clic ne produise pas deux fois le même, et il est unique par école grâce à
 * l'index partiel posé en v14. Sans numéro, le reçu remis au parent n'est
 * pas opposable — et l'inspection financière prévue par le décret 26-310
 * demande des états traçables.
 *
 * Si la v14 n'est pas encore appliquée, on encaisse quand même : le
 * numéro et le mode de règlement sont best-effort, ils ne doivent jamais
 * empêcher le directeur d'enregistrer un paiement.
 */
export async function markPaymentPaid(
  paymentId: string,
  method?: "especes" | "cheque" | "virement",
): Promise<ActionResult<{ receiptNo: string | null }>> {
  try {
    const schoolId = await getSchoolId();
    const admin = adminWriter();

    let receiptNo: string | null = null;
    try {
      const { data } = await admin.rpc("next_receipt_no", {
        p_school_id: schoolId,
      });
      if (typeof data === "string") receiptNo = data;
    } catch {
      /* v14 pas encore appliquée : on continue sans numéro */
    }

    const patch: Record<string, any> = {
      status: "paid",
      paid_at: new Date().toISOString(),
    };
    if (receiptNo) patch.receipt_no = receiptNo;
    if (method) patch.method = method;

    let { error } = await admin
      .from("payments")
      .update(patch)
      .eq("id", paymentId)
      .eq("school_id", schoolId);

    // PGRST204 = colonne absente (receipt_no / method) → on retente sans.
    if (error && (error as any).code === "PGRST204") {
      receiptNo = null;
      const retry = await admin
        .from("payments")
        .update({ status: "paid", paid_at: patch.paid_at })
        .eq("id", paymentId)
        .eq("school_id", schoolId);
      error = retry.error;
    }
    if (error) return actionError(error.message, "update");

    revalidatePath("/payments");
    revalidatePath("/dashboard");
    return { ok: true, receiptNo };
  } catch (err) {
    return actionCatch(err, "markPaymentPaid");
  }
}

// ─── STUDENT AVATAR ───────────────────────────────────────────────────────────
export async function updateStudentAvatar(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const schoolId = await getSchoolId();
    const admin = adminWriter();

    const studentId = String(formData.get("student_id") ?? "");
    const file = formData.get("avatar") as File | null;
    if (!studentId) return actionError("Élève requis", "validate");
    if (!file || !("size" in file) || file.size === 0) {
      return actionError("Image requise", "validate");
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return actionError(
        `Image trop lourde (max ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} Mo)`,
        "validate",
      );
    }

    const url = await uploadToBucket(admin, "avatars", schoolId, file);

    const { error } = await admin
      .from("students")
      .update({ avatar_url: url })
      .eq("id", studentId)
      .eq("school_id", schoolId);
    if (error) return actionError(error.message, "update");

    revalidatePath(`/students/${studentId}`);
    revalidatePath("/students");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "updateStudentAvatar");
  }
}

export async function removeStudentAvatar(
  studentId: string,
): Promise<ActionResult> {
  try {
    const schoolId = await getSchoolId();
    const { error } = await adminWriter()
      .from("students")
      .update({ avatar_url: null })
      .eq("id", studentId)
      .eq("school_id", schoolId);
    if (error) return actionError(error.message, "update");
    revalidatePath(`/students/${studentId}`);
    revalidatePath("/students");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "removeStudentAvatar");
  }
}

// ─── REMEDIALS (RATTRAPAGES) ──────────────────────────────────────────────────
export async function createRemedial(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const schoolId = await getSchoolId();
    const { profile } = await requireRole(["director"]);

    const studentId = String(formData.get("student_id") ?? "");
    const date = String(formData.get("session_date") ?? "");
    const duration = Number(formData.get("duration_minutes") ?? 0);
    const reason = String(formData.get("reason") ?? "").trim() || null;

    if (!studentId || !date) return actionError("Champs requis", "validate");
    if (!duration || duration <= 0) {
      return actionError("Durée invalide", "validate");
    }

    const { error } = await adminWriter().from("remedials").insert({
      school_id: schoolId,
      student_id: studentId,
      session_date: date,
      duration_minutes: duration,
      reason,
      created_by: profile.id,
    });
    if (error) {
      if (error.message?.toLowerCase().includes("does not exist")) {
        return actionError(
          "Migration manquante : appliquez supabase/migration_v7.sql dans Supabase.",
          "missing_migration",
        );
      }
      return actionError(error.message, "insert");
    }

    revalidatePath("/remedials");
    revalidatePath(`/students/${studentId}`);
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "createRemedial");
  }
}

export async function deleteRemedial(id: string): Promise<ActionResult> {
  try {
    const schoolId = await getSchoolId();
    const { error } = await adminWriter()
      .from("remedials")
      .delete()
      .eq("id", id)
      .eq("school_id", schoolId);
    if (error) return actionError(error.message, "delete");
    revalidatePath("/remedials");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "deleteRemedial");
  }
}

// ─── EXAMS ────────────────────────────────────────────────────────────────────
export async function createExam(formData: FormData): Promise<ActionResult> {
  try {
    const { profile, schoolId, scope } = await getStaffContext();

    const classId = String(formData.get("class_id") ?? "");
    const subject = String(formData.get("subject") ?? "").trim();
    const examDate = String(formData.get("exam_date") ?? "");
    const description = String(formData.get("description") ?? "").trim() || null;

    if (!classId || !subject || !examDate) {
      return actionError("Champs requis", "validate");
    }
    if (!scope.canWrite(classId, subject)) {
      return outOfScope(`${subject} dans cette classe`);
    }

    const { error } = await adminWriter().from("exams").insert({
      school_id: schoolId,
      class_id: classId,
      subject,
      exam_date: examDate,
      description,
      created_by: profile.id,
    });
    if (error) {
      if (error.message?.toLowerCase().includes("does not exist")) {
        return actionError(
          "Migration manquante : appliquez supabase/migration_v7.sql dans Supabase.",
          "missing_migration",
        );
      }
      return actionError(error.message, "insert");
    }

    await logActivity({
      schoolId,
      actorId: profile.id,
      actorName: profile.full_name,
      action: "exam.create",
      summary: `Examen ${subject} le ${examDate} — ${await classLabel(classId)}`,
      classId,
      subject,
    });

    revalidatePath("/exams");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "createExam");
  }
}

export async function deleteExam(id: string): Promise<ActionResult> {
  try {
    const { schoolId, scope } = await getStaffContext();

    if (!scope.unlimited) {
      const { data: row } = await adminWriter()
        .from("exams")
        .select("class_id, subject")
        .eq("id", id)
        .eq("school_id", schoolId)
        .maybeSingle();
      if (!row) return actionError("Examen introuvable.", "lookup");
      if (!scope.canWrite((row as any).class_id, (row as any).subject)) {
        return outOfScope("Cet examen");
      }
    }

    const { error } = await adminWriter()
      .from("exams")
      .delete()
      .eq("id", id)
      .eq("school_id", schoolId);
    if (error) return actionError(error.message, "delete");
    revalidatePath("/exams");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "deleteExam");
  }
}

// ─── PHOTOS (class or individual) ─────────────────────────────────────────────
export async function uploadPhoto(formData: FormData): Promise<ActionResult> {
  try {
    const schoolId = await getSchoolId();
    const { profile } = await requireRole(["director"]);
    const admin = adminWriter();

    const scope = String(formData.get("scope") ?? "");
    const classId = String(formData.get("class_id") ?? "") || null;
    const studentId = String(formData.get("student_id") ?? "") || null;
    const caption = String(formData.get("caption") ?? "").trim() || null;
    const file = formData.get("photo") as File | null;

    if (!file || !("size" in file) || file.size === 0) {
      return actionError("Image requise", "validate");
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return actionError(
        `Image trop lourde (max ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} Mo)`,
        "validate",
      );
    }
    if (scope === "class" && !classId) {
      return actionError("Classe requise", "validate");
    }
    if (scope === "individual" && !studentId) {
      return actionError("Élève requis", "validate");
    }

    // La classe ou l'élève vient du formulaire, et l'écriture passe par la
    // clé de service : on vérifie qu'il appartient bien à l'école. Sans ça,
    // une photo pourrait être rattachée à la classe d'un autre
    // établissement — et montrée à ses familles.
    if (scope === "class" && classId) {
      const { data: c } = await admin
        .from("classes")
        .select("id")
        .eq("id", classId)
        .eq("school_id", schoolId)
        .maybeSingle();
      if (!c) return actionError("Classe introuvable", "validate");
    }
    if (scope === "individual" && studentId) {
      const { data: st } = await admin
        .from("students")
        .select("id")
        .eq("id", studentId)
        .eq("school_id", schoolId)
        .maybeSingle();
      if (!st) return actionError("Élève introuvable", "validate");
    }

    const url = await uploadToBucket(admin, "photos", schoolId, file);

    const { error } = await admin.from("photos").insert({
      school_id: schoolId,
      class_id: scope === "class" ? classId : null,
      student_id: scope === "individual" ? studentId : null,
      url,
      caption,
      uploaded_by: profile.id,
    });
    if (error) return actionError(error.message, "insert");

    revalidatePath("/photos");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "uploadPhoto");
  }
}

export async function deletePhoto(id: string): Promise<ActionResult> {
  try {
    const schoolId = await getSchoolId();
    const { error } = await adminWriter()
      .from("photos")
      .delete()
      .eq("id", id)
      .eq("school_id", schoolId);
    if (error) return actionError(error.message, "delete");
    revalidatePath("/photos");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "deletePhoto");
  }
}

/** Hard ceiling for any single upload (avatars + photos). */
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

// ─── STORAGE HELPER ───────────────────────────────────────────────────────────
// Takes either the user-scoped or admin client. createStudent passes the
// admin client; uploadPhoto / updateStudentAvatar pass the user client (which
// hits the storage RLS policies installed in migration_v7).
async function uploadToBucket(
  client: { storage: any },
  bucket: "avatars" | "photos",
  schoolId: string,
  file: File,
): Promise<string> {
  const rawName = (file as any).name as string | undefined;
  const ext = rawName && rawName.includes(".")
    ? rawName.split(".").pop()!.toLowerCase()
    : "jpg";
  const safeExt = /^(jpe?g|png|webp|gif|avif|heic)$/i.test(ext) ? ext : "jpg";
  const key = `${schoolId}/${crypto.randomUUID()}.${safeExt}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  const { error } = await client.storage
    .from(bucket)
    .upload(key, buffer, {
      contentType: file.type || `image/${safeExt}`,
      upsert: false,
    });
  if (error) {
    throw new Error(`Échec téléversement (${bucket}) : ${error.message}`);
  }

  const { data } = client.storage.from(bucket).getPublicUrl(key);
  return data.publicUrl;
}

// ─── MESSAGES ─────────────────────────────────────────────────────────────────
/**
 * sendMessage — never throws. Returns a structured result so the client
 * component can surface the real Supabase error (PG code, hint, payload)
 * instead of the opaque "Server Components render" digest.
 */
export type SendMessageResult =
  | { ok: true; recipientCount: number }
  | { ok: false; error: string; step: string; details?: Record<string, unknown> };

export async function sendMessage(formData: FormData): Promise<SendMessageResult> {
  let step = "init";
  try {
    step = "auth";
    const { profile } = await requireRole(["director", "parent", "student"]);
    if (!profile.school_id) {
      return {
        ok: false,
        error: "Aucune école assignée.",
        step,
        details: { profileId: profile.id, role: profile.role },
      };
    }

    step = "parse";
    const subject = String(formData.get("subject") ?? "").trim();
    const body = String(formData.get("body") ?? "").trim();
    if (!subject || !body) {
      return { ok: false, error: "Sujet et message requis.", step };
    }

    const scope = String(formData.get("scope") ?? "student");
    const studentId = String(formData.get("student_id") ?? "") || null;
    const classId = String(formData.get("class_id") ?? "") || null;
    const parentId = String(formData.get("parent_id") ?? "") || null;

    // Réponse autorisée ou non. Seul un directeur peut fermer un fil : une
    // famille qui écrit à l'école attend forcément une réponse possible.
    const allowReply =
      profile.role === "director"
        ? formData.get("allow_reply") !== "false"
        : true;

    step = "client";
    const admin = adminWriter();

    step = "resolve_recipients";
    const recipients = await resolveRecipients(admin, profile.school_id, {
      scope: profile.role === "director" ? scope : scope === "parent" ? "none" : scope,
      studentId,
      classId,
      parentId,
    });
    const finalRecipients = Array.from(new Set(recipients)).filter(
      (id) => id && id !== profile.id,
    );

    if (finalRecipients.length === 0 && scope !== "broadcast") {
      return {
        ok: false,
        error:
          "Aucun destinataire trouvé. L'élève ou sa famille doit avoir un compte (code de connexion utilisé).",
        step,
        details: { scope, studentId, classId },
      };
    }

    step = "insert_messages";
    const rows =
      finalRecipients.length > 0
        ? finalRecipients.map((rid) => ({
            school_id: profile.school_id!,
            sender_id: profile.id,
            recipient_id: rid,
            subject,
            body,
            allow_reply: allowReply,
          }))
        : [
            {
              school_id: profile.school_id!,
              sender_id: profile.id,
              recipient_id: null,
              subject,
              body,
              allow_reply: allowReply,
            },
          ];

    console.log("[sendMessage] inserting", {
      count: rows.length,
      scope,
      studentId,
      classId,
    });

    let { error: insertError } = await admin.from("messages").insert(rows);

    // `allow_reply` arrive avec la migration v17. Tant qu'elle n'est pas
    // appliquée, on renvoie sans la colonne plutôt que de bloquer l'envoi :
    // une école ne doit pas perdre sa messagerie parce qu'un déploiement
    // précède une migration.
    if (insertError && (insertError as any).code === "PGRST204") {
      const stripped = rows.map(({ allow_reply, ...rest }) => rest);
      ({ error: insertError } = await admin.from("messages").insert(stripped));
    }

    if (insertError) {
      console.error("[sendMessage] INSERT FAILED", {
        message: insertError.message,
        code: (insertError as any).code,
        details: (insertError as any).details,
        hint: (insertError as any).hint,
      });

      const pgCode = (insertError as any).code;
      const isMissingTable = pgCode === "PGRST205";
      const isMissingColumn = pgCode === "PGRST204";

      return {
        ok: false,
        error: isMissingTable
          ? "Table messages introuvable. Appliquez supabase/migration_v10.sql dans Supabase."
          : isMissingColumn
            ? `Colonne manquante dans messages : ${insertError.message}. Appliquez supabase/migration_v10.sql.`
            : insertError.message,
        step,
        details: {
          code: pgCode,
          hint: (insertError as any).hint,
          pgDetails: (insertError as any).details,
          rowCount: rows.length,
        },
      };
    }

    await pushToProfiles(
      scope === "broadcast" && profile.school_id
        ? await schoolAccounts(profile.school_id, profile.id)
        : finalRecipients,
      {
        key: "push.n.message",
        vars: { name: profile.full_name ?? "" },
        body: subject,
        url: `/messages/${profile.id}`,
        tag: `message-${profile.id}`,
      },
    );

    revalidatePath("/messages");
    return { ok: true, recipientCount: rows.length };
  } catch (err: any) {
    console.error("[sendMessage] UNCAUGHT", {
      step,
      message: err?.message,
      stack: err?.stack,
    });
    return {
      ok: false,
      error: err?.message ?? "Erreur inconnue",
      step,
      details: { stack: err?.stack },
    };
  }
}

async function resolveRecipients(
  client: any,
  schoolId: string,
  opts: {
    scope: string;
    studentId: string | null;
    classId: string | null;
    parentId?: string | null;
  },
): Promise<string[]> {
  if (opts.scope === "broadcast") return [];

  // Un parent précis : on vérifie qu'il appartient bien à CETTE école.
  if (opts.scope === "parent") {
    if (!opts.parentId) return [];
    const { data: p } = await client
      .from("profiles")
      .select("id")
      .eq("id", opts.parentId)
      .eq("school_id", schoolId)
      .eq("role", "parent")
      .maybeSingle();
    return p ? [p.id as string] : [];
  }

  let studentIds: string[] = [];
  if (opts.scope === "student" && opts.studentId) {
    studentIds = [opts.studentId];
  } else if (opts.scope === "class" && opts.classId) {
    const { data: kids } = await client
      .from("students")
      .select("id")
      .eq("school_id", schoolId)
      .eq("class_id", opts.classId);
    studentIds = (kids ?? []).map((k: any) => k.id);
  }

  if (studentIds.length === 0) return [];

  // Pull students once for parent_id, then profiles linked via student_id.
  const [{ data: students }, { data: linkedProfiles }] = await Promise.all([
    client
      .from("students")
      .select("id, parent_id")
      .in("id", studentIds),
    client
      .from("profiles")
      .select("id, student_id")
      .in("student_id", studentIds),
  ]);

  const recipients: string[] = [];
  (students ?? []).forEach((s: any) => {
    if (s.parent_id) recipients.push(s.parent_id);
  });
  (linkedProfiles ?? []).forEach((p: any) => {
    recipients.push(p.id);
  });
  return recipients;
}

/**
 * Create a school-wide announcement. Director-only.
 *
 * One row in `announcements` is visible to every member of the school
 * (directors, students, parents) via the RLS policy installed in
 * migration_v12.sql.
 */
export type AnnouncementResult =
  | { ok: true; id: string }
  | { ok: false; error: string; step: string; details?: Record<string, unknown> };

export async function createAnnouncement(
  formData: FormData,
): Promise<AnnouncementResult> {
  let step = "init";
  try {
    step = "auth";
    const { profile } = await requireRole(["director"]);
    if (!profile.school_id) {
      return { ok: false, error: "Aucune école assignée.", step };
    }

    step = "parse";
    const title = String(formData.get("title") ?? "").trim();
    const body = String(formData.get("body") ?? "").trim();
    if (!title) return { ok: false, error: "Titre requis.", step };
    if (!body) return { ok: false, error: "Contenu requis.", step };

    // Destinataire : vide = toute l'école (le choix par défaut), sinon une
    // classe. On vérifie qu'elle appartient bien à l'école : l'identifiant
    // vient du formulaire, et l'écriture passe par la clé de service.
    step = "target";
    const classId = String(formData.get("class_id") ?? "").trim() || null;
    if (classId) {
      const { data: cls } = await adminWriter()
        .from("classes")
        .select("id")
        .eq("id", classId)
        .eq("school_id", profile.school_id)
        .maybeSingle();
      if (!cls) return { ok: false, error: "Classe introuvable.", step };
    }

    step = "insert";
    const row: Record<string, unknown> = {
      school_id: profile.school_id,
      title,
      body,
      created_by: profile.id,
    };
    // La colonne n'est écrite que si une classe est choisie : une annonce
    // pour toute l'école reste possible tant que la v22 n'est pas appliquée.
    if (classId) row.class_id = classId;

    const { data, error } = await adminWriter()
      .from("announcements")
      .insert(row)
      .select("id")
      .single();

    if (error) {
      const pgCode = (error as any).code;
      if (classId && (pgCode === "PGRST204" || pgCode === "42703")) {
        return {
          ok: false,
          error:
            "Envoi par classe indisponible : appliquez supabase/migration_v22.sql dans Supabase.",
          step,
          details: { code: pgCode },
        };
      }
      if (pgCode === "PGRST205") {
        return {
          ok: false,
          error:
            "Table announcements introuvable. Appliquez supabase/migration_v12.sql.",
          step,
          details: { code: pgCode },
        };
      }
      return {
        ok: false,
        error: error.message,
        step,
        details: {
          code: pgCode,
          hint: (error as any).hint,
        },
      };
    }

    await pushToProfiles(
      classId
        ? await classFamilyAccounts(classId, profile.school_id!)
        : await schoolAccounts(profile.school_id!, profile.id),
      { key: "push.n.announcement", body: title, url: "/announcements", tag: "announcement" },
    );

    revalidatePath("/announcements");
    revalidatePath("/dashboard");
    return { ok: true, id: (data as any).id };
  } catch (err: any) {
    console.error("[createAnnouncement] UNCAUGHT", err);
    return {
      ok: false,
      error: err?.message ?? "Erreur inconnue",
      step,
      details: { stack: err?.stack },
    };
  }
}

export async function deleteAnnouncement(
  id: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    // L'écriture passe par la clé de service, qui ignore la RLS : sans le
    // filtre sur l'école, un directeur pourrait effacer l'annonce d'une
    // autre école en connaissant son identifiant.
    const schoolId = await getSchoolId();
    if (!id) return { ok: false, error: "ID requis" };
    const { error } = await adminWriter()
      .from("announcements")
      .delete()
      .eq("id", id)
      .eq("school_id", schoolId);
    if (error) return { ok: false, error: error.message };
    revalidatePath("/announcements");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message ?? "Erreur" };
  }
}

/**
 * Send a message inside a conversation thread to a specific partner
 * profile. Both directions (student → director, director → student,
 * parent → director, etc.) go through here. Used by /messages/[partnerId].
 */
export type SendInThreadResult =
  | { ok: true; messageId: string }
  | { ok: false; error: string; step: string; details?: Record<string, unknown> };

export async function sendMessageInThread(
  partnerId: string,
  body: string,
): Promise<SendInThreadResult> {
  let step = "init";
  try {
    step = "auth";
    const { profile } = await requireRole(["director", "parent", "student"]);
    if (!profile.school_id) {
      return { ok: false, error: "Aucune école assignée.", step };
    }

    step = "validate";
    const trimmed = (body ?? "").trim();
    if (!trimmed) return { ok: false, error: "Message vide.", step };
    if (!partnerId || partnerId === profile.id) {
      return { ok: false, error: "Destinataire invalide.", step };
    }

    step = "load_partner";
    const admin = adminWriter();
    const { data: partner, error: pErr } = await admin
      .from("profiles")
      .select("id, school_id")
      .eq("id", partnerId)
      .maybeSingle();
    if (pErr) return { ok: false, error: pErr.message, step };
    if (!partner) return { ok: false, error: "Destinataire introuvable.", step };
    if ((partner as any).school_id !== profile.school_id) {
      return {
        ok: false,
        error: "Destinataire dans une autre école.",
        step,
      };
    }

    step = "find_prev_subject";
    const { data: prev } = await admin
      .from("messages")
      .select("subject, sender_id, allow_reply")
      .or(
        `and(sender_id.eq.${profile.id},recipient_id.eq.${partnerId}),and(sender_id.eq.${partnerId},recipient_id.eq.${profile.id})`,
      )
      .order("created_at", { ascending: false })
      .limit(1);
    const subject = (prev?.[0] as any)?.subject ?? "Conversation";

    step = "check_reply_allowed";
    // Le masquage du champ de saisie côté navigateur est un confort, pas une
    // règle : on revérifie ici, sinon un appel direct à l'action contournerait
    // la décision du directeur.
    if (profile.role !== "director") {
      const last = prev?.[0] as any;
      // `allow_reply` absent = migration v17 pas encore appliquée : on laisse
      // passer plutôt que de bloquer toutes les réponses.
      const closed =
        last &&
        last.sender_id === partnerId &&
        last.allow_reply === false;
      if (closed) {
        return {
          ok: false,
          error: "Ce message n'attend pas de réponse.",
          step,
        };
      }
    }

    step = "insert";
    const payload: Record<string, unknown> = {
      school_id: profile.school_id,
      sender_id: profile.id,
      recipient_id: partnerId,
      subject,
      body: trimmed,
      // Une réponse n'est jamais fermée : qui répond attend une suite.
      allow_reply: true,
    };
    let { data: inserted, error: insertError } = await admin
      .from("messages")
      .insert(payload)
      .select("id")
      .single();

    // Même repli que pour la diffusion : v17 pas encore appliquée.
    if (insertError && (insertError as any).code === "PGRST204") {
      const { allow_reply, ...stripped } = payload;
      ({ data: inserted, error: insertError } = await admin
        .from("messages")
        .insert(stripped)
        .select("id")
        .single());
    }

    if (insertError || !inserted) {
      return {
        ok: false,
        error: insertError?.message ?? "Insertion échouée",
        step,
        details: {
          code: (insertError as any)?.code,
          hint: (insertError as any)?.hint,
        },
      };
    }

    await pushToProfiles([partnerId], {
      key: "push.n.message",
      vars: { name: profile.full_name ?? "" },
      body: trimmed,
      url: `/messages/${profile.id}`,
      tag: `message-${profile.id}`,
    });

    revalidatePath("/messages");
    revalidatePath(`/messages/${partnerId}`);
    return { ok: true, messageId: (inserted as any).id };
  } catch (err: any) {
    console.error("[sendMessageInThread] UNCAUGHT", {
      step,
      message: err?.message,
      stack: err?.stack,
    });
    return {
      ok: false,
      error: err?.message ?? "Erreur inconnue",
      step,
      details: { stack: err?.stack },
    };
  }
}

/**
 * Reply to a received message. Allowed for ALL roles (director, parent,
 * student) — the caller must be the recipient of the original message.
 * Returns a structured result so the UI shows the real error if any.
 */
export type ReplyResult =
  | { ok: true }
  | { ok: false; error: string; step: string; details?: Record<string, unknown> };

export async function sendReply(formData: FormData): Promise<ReplyResult> {
  let step = "init";
  try {
    step = "auth";
    const { profile } = await requireRole(["director", "parent", "student"]);
    if (!profile.school_id) {
      return { ok: false, error: "Aucune école assignée.", step };
    }

    step = "parse";
    const originalMessageId = String(formData.get("original_message_id") ?? "");
    const body = String(formData.get("body") ?? "").trim();
    if (!originalMessageId) {
      return { ok: false, error: "Message original requis.", step };
    }
    if (!body) {
      return { ok: false, error: "Message vide.", step };
    }

    step = "load_original";
    const admin = adminWriter();
    const { data: original, error: loadErr } = await admin
      .from("messages")
      .select("id, school_id, sender_id, recipient_id, subject")
      .eq("id", originalMessageId)
      .maybeSingle();

    if (loadErr) {
      return {
        ok: false,
        error: loadErr.message,
        step,
        details: { code: (loadErr as any).code },
      };
    }
    if (!original) {
      return { ok: false, error: "Message introuvable.", step };
    }

    // Caller must be the recipient of the original message. We never let
    // someone reply to a message they didn't receive — that would let a
    // director impersonate a student in a thread.
    if ((original as any).recipient_id !== profile.id) {
      return {
        ok: false,
        error: "Vous ne pouvez répondre qu'aux messages reçus.",
        step,
        details: {
          callerProfileId: profile.id,
          originalRecipient: (original as any).recipient_id,
        },
      };
    }

    const subj = (original as any).subject as string;
    const replySubject = subj.startsWith("Re:") ? subj : `Re: ${subj}`;

    step = "insert_reply";
    const { error: insertError } = await admin.from("messages").insert({
      school_id: (original as any).school_id,
      sender_id: profile.id,
      recipient_id: (original as any).sender_id,
      subject: replySubject,
      body,
    });

    if (insertError) {
      console.error("[sendReply] INSERT failed", {
        message: insertError.message,
        code: (insertError as any).code,
        details: (insertError as any).details,
      });
      return {
        ok: false,
        error: insertError.message,
        step,
        details: {
          code: (insertError as any).code,
          hint: (insertError as any).hint,
        },
      };
    }

    revalidatePath("/messages");
    return { ok: true };
  } catch (err: any) {
    console.error("[sendReply] UNCAUGHT", {
      step,
      message: err?.message,
      stack: err?.stack,
    });
    return {
      ok: false,
      error: err?.message ?? "Erreur inconnue",
      step,
      details: { stack: err?.stack },
    };
  }
}

export async function markMessageRead(
  messageId: string,
): Promise<ActionResult> {
  const { profile } = await requireRole(["director", "parent", "student"]);
  const { error } = await adminWriter()
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("id", messageId)
    .eq("recipient_id", profile.id)
    .is("read_at", null);
  if (error) {
    // Non-fatal: a failed read-receipt must never break the thread view.
    console.warn("[markMessageRead]", error);
    return actionError(error.message, "update");
  }
  revalidatePath("/messages");
  revalidatePath("/dashboard");
  return { ok: true };
}

/**
 * Marks every still-unread message addressed to the current user as read.
 * Called by the bell's "Tout marquer comme lu" footer button — actually
 * clears the unread badge in DB, not just localStorage.
 */
export async function markAllNotificationsRead() {
  const { profile } = await requireRole(["director", "teacher", "parent", "student"]);
  const { error } = await adminWriter()
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("recipient_id", profile.id)
    .is("read_at", null);
  if (error) {
    // Non-fatal — the localStorage lastSeen will still hide them client-side.
    console.warn("[markAllNotificationsRead]", error);
  }
  revalidatePath("/messages");
  revalidatePath("/dashboard");
}
