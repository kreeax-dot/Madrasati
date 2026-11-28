"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Inscription PARENT par code, en deux temps — symétrique du parcours élève
 * de `signup.ts`, et volontairement calquée dessus (même template d'email
 * Magic Link, déjà configuré côté opérateur).
 *
 *   PHASE 1 — requestParentSignup
 *     Valide le code parent, crée (ou retrouve) l'utilisateur auth en
 *     `email_confirm: false`, pré-crée le profil `parent`, envoie l'OTP.
 *     L'enfant n'est PAS encore rattaché : tant que l'email n'est pas
 *     vérifié, personne ne doit pouvoir revendiquer un élève.
 *
 *   PHASE 2 — verifyParentSignupOtp
 *     Vérifie l'OTP (session ouverte), marque le code consommé, PUIS
 *     rattache l'élève au parent (`students.parent_id`).
 *
 * Plusieurs enfants : le directeur génère un code par enfant. Le parent
 * consomme chaque code avec le MÊME email ; chaque passage ajoute un enfant
 * au même compte au lieu d'en créer un nouveau.
 */

export type ParentSignupRequestResult =
  | { ok: true; email: string; studentName: string }
  | { ok: false; error: string; step: string };

export async function requestParentSignup(
  formData: FormData,
): Promise<ParentSignupRequestResult> {
  let step = "init";
  try {
    step = "parse";
    const code = String(formData.get("code") ?? "").trim().toUpperCase();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");
    const fullName = String(formData.get("full_name") ?? "").trim();

    if (!code) return { ok: false, error: "Code requis", step };
    if (!fullName) return { ok: false, error: "Votre nom est requis", step };
    if (!email) return { ok: false, error: "Email requis", step };
    if (password.length < 6) {
      return { ok: false, error: "Mot de passe trop court (min. 6)", step };
    }

    const admin = createAdminClient();

    step = "validate_code";
    const { data: codeRow, error: codeErr } = await admin
      .from("parent_codes")
      .select("id, student_id, school_id, used_at, expires_at")
      .eq("code", code)
      .maybeSingle();

    if (codeErr) {
      if (codeErr.message?.toLowerCase().includes("could not find the table")) {
        return {
          ok: false,
          error:
            "Migration manquante : appliquez supabase/migration_v13.sql dans Supabase.",
          step: "missing_migration",
        };
      }
      return { ok: false, error: codeErr.message, step };
    }
    if (!codeRow) return { ok: false, error: "Code invalide", step };
    if (codeRow.used_at) return { ok: false, error: "Code déjà utilisé", step };
    if (codeRow.expires_at && new Date(codeRow.expires_at) < new Date()) {
      return { ok: false, error: "Code expiré", step };
    }

    step = "resolve_student";
    const { data: student } = await admin
      .from("students")
      .select("full_name")
      .eq("id", codeRow.student_id)
      .maybeSingle();
    const studentName = (student as any)?.full_name ?? "votre enfant";

    step = "create_or_lookup_user";
    let userId: string | null = null;
    let createdNow = false;

    try {
      const { data: existing } = await admin.auth.admin.listUsers({
        page: 1,
        perPage: 200,
      });
      const found = existing?.users?.find(
        (u) => (u.email ?? "").toLowerCase() === email,
      );
      if (found) userId = found.id;
    } catch {
      /* best-effort : si la liste échoue on tente la création */
    }

    // Un compte existant qui n'est PAS un parent ne doit pas basculer de rôle
    // parce qu'on lui a donné un code parent.
    if (userId) {
      step = "check_existing_role";
      const { data: existingProfile } = await admin
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();
      const role = (existingProfile as any)?.role;
      if (role && role !== "parent") {
        return {
          ok: false,
          error:
            "Cet email est déjà utilisé par un compte " +
            (role === "student" ? "élève" : role === "director" ? "directeur" : role) +
            ". Utilisez une autre adresse.",
          step,
        };
      }
    }

    step = "create_user";
    if (!userId) {
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: false,
        user_metadata: {
          full_name: fullName,
          role: "parent",
          pending_parent_code: code,
        },
      });
      if (createErr || !created?.user) {
        return {
          ok: false,
          error: createErr?.message ?? "Erreur de création du compte",
          step,
        };
      }
      userId = created.user.id;
      createdNow = true;
    } else {
      await admin.auth.admin.updateUserById(userId, {
        password,
        user_metadata: {
          full_name: fullName,
          role: "parent",
          pending_parent_code: code,
        },
      });
    }

    step = "upsert_profile";
    const { error: profileErr } = await admin.from("profiles").upsert(
      {
        id: userId!,
        email,
        full_name: fullName,
        role: "parent",
        school_id: codeRow.school_id,
      },
      { onConflict: "id" },
    );
    if (profileErr) {
      if (createdNow) await admin.auth.admin.deleteUser(userId!);
      return { ok: false, error: profileErr.message, step };
    }

    step = "send_otp";
    const server = createClient();
    const { error: otpErr } = await server.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false },
    });
    if (otpErr) {
      console.error("[requestParentSignup] signInWithOtp failed:", otpErr);
      return {
        ok: false,
        error: `Envoi du code échoué : ${otpErr.message}`,
        step,
      };
    }

    return { ok: true, email, studentName };
  } catch (err: any) {
    console.error("[requestParentSignup] UNCAUGHT", {
      step,
      message: err?.message,
    });
    return { ok: false, error: err?.message ?? "Erreur inconnue", step };
  }
}

export type ParentSignupVerifyResult =
  | { ok: true; linkedStudents: number }
  | { ok: false; error: string; step: string };

export async function verifyParentSignupOtp(
  formData: FormData,
): Promise<ParentSignupVerifyResult> {
  let step = "init";
  try {
    step = "parse";
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const token = String(formData.get("token") ?? "").trim();
    if (!email || !token) {
      return { ok: false, error: "Email et code requis", step };
    }

    step = "verify_otp";
    const server = createClient();
    const { error: verifyErr } = await server.auth.verifyOtp({
      email,
      token,
      type: "email",
    });
    if (verifyErr) {
      const msg = verifyErr.message?.toLowerCase() ?? "";
      const userFacing = msg.includes("expired")
        ? "Code expiré. Demandez-en un nouveau."
        : msg.includes("invalid") || msg.includes("not found")
          ? "Code invalide."
          : verifyErr.message;
      return { ok: false, error: userFacing, step };
    }

    step = "load_session_user";
    const {
      data: { user },
    } = await server.auth.getUser();
    if (!user) {
      return { ok: false, error: "Session introuvable après vérification", step };
    }

    const pendingCode = (user.user_metadata as any)?.pending_parent_code as
      | string
      | undefined;
    if (!pendingCode) {
      // L'email est vérifié et la session ouverte : on ne bloque pas, mais
      // aucun enfant n'a pu être rattaché.
      console.warn("[verifyParentSignupOtp] pas de pending_parent_code");
      return { ok: true, linkedStudents: 0 };
    }

    const admin = createAdminClient();

    step = "consume_code";
    // On consomme le code AVANT de rattacher, et uniquement s'il est encore
    // libre : `is("used_at", null)` + `select` rend l'opération atomique, donc
    // deux vérifications simultanées ne peuvent pas rattacher deux fois.
    const { data: consumed, error: consumeErr } = await admin
      .from("parent_codes")
      .update({ used_at: new Date().toISOString(), used_by: user.id })
      .eq("code", pendingCode)
      .is("used_at", null)
      .select("student_id, school_id")
      .maybeSingle();

    if (consumeErr) {
      console.error("[verifyParentSignupOtp] consume failed:", consumeErr);
      return { ok: false, error: consumeErr.message, step };
    }
    if (!consumed) {
      // Déjà consommé (double soumission) — la session est valide, on
      // n'annule rien.
      return { ok: true, linkedStudents: 0 };
    }

    step = "link_student";
    const { error: linkErr } = await admin
      .from("students")
      .update({ parent_id: user.id })
      .eq("id", (consumed as any).student_id)
      .eq("school_id", (consumed as any).school_id);
    if (linkErr) {
      console.error("[verifyParentSignupOtp] link failed:", linkErr);
      return { ok: false, error: linkErr.message, step };
    }

    step = "count_children";
    const { count } = await admin
      .from("students")
      .select("id", { count: "exact", head: true })
      .eq("parent_id", user.id);

    return { ok: true, linkedStudents: count ?? 1 };
  } catch (err: any) {
    console.error("[verifyParentSignupOtp] UNCAUGHT", {
      step,
      message: err?.message,
    });
    return { ok: false, error: err?.message ?? "Erreur inconnue", step };
  }
}

/**
 * Rattache un enfant SUPPLÉMENTAIRE à un parent déjà connecté.
 *
 * Deuxième enfant : le parent est déjà dans l'app, il n'a pas à refaire une
 * inscription ni à repasser par un OTP — il saisit simplement le code que le
 * directeur lui a donné pour cet enfant.
 */
export type LinkChildResult =
  | { ok: true; studentName: string }
  | { ok: false; error: string; step: string };

export async function linkAnotherChild(
  formData: FormData,
): Promise<LinkChildResult> {
  let step = "init";
  try {
    step = "auth";
    const server = createClient();
    const {
      data: { user },
    } = await server.auth.getUser();
    if (!user) return { ok: false, error: "Non connecté", step };

    const admin = createAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("role, school_id")
      .eq("id", user.id)
      .maybeSingle();
    if ((profile as any)?.role !== "parent") {
      return { ok: false, error: "Réservé aux comptes parents", step };
    }

    step = "parse";
    const code = String(formData.get("code") ?? "").trim().toUpperCase();
    if (!code) return { ok: false, error: "Code requis", step };

    step = "consume_code";
    const { data: consumed, error: consumeErr } = await admin
      .from("parent_codes")
      .update({ used_at: new Date().toISOString(), used_by: user.id })
      .eq("code", code)
      .is("used_at", null)
      .select("student_id, school_id")
      .maybeSingle();
    if (consumeErr) return { ok: false, error: consumeErr.message, step };
    if (!consumed) {
      return { ok: false, error: "Code invalide ou déjà utilisé", step };
    }

    // Un parent ne peut pas rattacher un enfant d'une autre école que la
    // sienne — sinon son `school_id` ne correspondrait plus à ses enfants et
    // toutes les lectures RLS deviendraient incohérentes.
    const profileSchool = (profile as any)?.school_id;
    if (profileSchool && profileSchool !== (consumed as any).school_id) {
      // On relibère le code : il n'a pas servi.
      await admin
        .from("parent_codes")
        .update({ used_at: null, used_by: null })
        .eq("code", code);
      return {
        ok: false,
        error: "Ce code appartient à une autre école.",
        step,
      };
    }

    step = "link_student";
    const studentId = (consumed as any).student_id as string;

    // `parent_id` n'est posé que s'il est libre : l'écraser couperait
    // l'accès du parent déjà rattaché.
    const { data: existing } = await admin
      .from("students")
      .select("parent_id, full_name")
      .eq("id", studentId)
      .eq("school_id", (consumed as any).school_id)
      .maybeSingle();

    if (!existing) {
      return { ok: false, error: "Élève introuvable.", step };
    }

    if (!(existing as any).parent_id) {
      const { error: linkErr } = await admin
        .from("students")
        .update({ parent_id: user.id })
        .eq("id", studentId);
      if (linkErr) return { ok: false, error: linkErr.message, step };
    }

    // Source de vérité : la table de liaison porte tous les parents.
    const { error: spErr } = await admin
      .from("student_parents")
      .upsert(
        { student_id: studentId, parent_id: user.id },
        { onConflict: "student_id,parent_id" },
      );
    if (
      spErr &&
      !spErr.message?.toLowerCase().includes("could not find the table")
    ) {
      return { ok: false, error: spErr.message, step };
    }

    return { ok: true, studentName: (existing as any).full_name ?? "" };
  } catch (err: any) {
    console.error("[linkAnotherChild] UNCAUGHT", { step, message: err?.message });
    return { ok: false, error: err?.message ?? "Erreur inconnue", step };
  }
}

/** Renvoie l'OTP au parent — même mécanique que côté élève. */
export async function resendParentSignupOtp(
  email: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const server = createClient();
    const { error } = await server.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: false },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message ?? "Erreur" };
  }
}
