"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import {
  actionCatch,
  actionError,
  type ActionResult,
} from "@/lib/action-result";

/**
 * Activation d'un compte par code — élève, parent ou directeur.
 *
 * LE PRINCIPE
 *
 * Personne ne choisit le mot de passe de quelqu'un d'autre. Celui qui crée
 * un accès (moi pour un directeur, un directeur pour une famille) émet un
 * code à usage unique, remis de la main à la main. Le compte naît à la
 * première connexion, au moment où la personne choisit son propre mot de
 * passe.
 *
 * POURQUOI PLUS D'OTP ICI
 *
 * Le code EST la preuve d'autorisation : il a été remis en personne par
 * l'école. Un OTP par-dessus ne prouverait que la maîtrise de l'adresse
 * email, au prix d'un écran de plus, d'un email qui tarde, et d'un parcours
 * qui échoue quand la boîte mail est pleine ou le SMTP lent. L'OTP reste là
 * où il est vraiment nécessaire : « mot de passe oublié », où il n'y a plus
 * de code et où la seule preuve disponible est l'adresse.
 *
 * CE QUE ÇA DÉPLACE
 *
 * La justesse de l'email n'est plus vérifiée par la machine mais par la
 * personne qui l'a saisie. Une faute de frappe ne bloque pas l'inscription,
 * elle bloque la récupération plus tard. D'où `adminUpdateAccountEmail` dans
 * la console, et la correction côté directeur sur la fiche élève.
 */

type Kind = "student" | "parent" | "director" | "teacher";

/**
 * Rattache un parent à un élève.
 *
 * Deux écritures, et c'est assumé : `student_parents` est la source de
 * vérité (elle porte les deux parents), mais onze policies RLS d'origine
 * s'appuient encore sur `students.parent_id`. On garde donc ce champ pour le
 * PREMIER parent — on ne l'écrase jamais, sans quoi inscrire la mère
 * couperait l'accès du père.
 *
 * Renvoie un message d'erreur, ou `null` si tout s'est bien passé.
 */
async function linkParentToStudent(
  admin: ReturnType<typeof createAdminClient>,
  parentId: string,
  studentId: string,
): Promise<string | null> {
  const { data: student } = await admin
    .from("students")
    .select("parent_id")
    .eq("id", studentId)
    .maybeSingle();

  if (!(student as any)?.parent_id) {
    const { error } = await admin
      .from("students")
      .update({ parent_id: parentId })
      .eq("id", studentId);
    if (error) return error.message;
  }

  const { error: linkErr } = await admin
    .from("student_parents")
    .upsert(
      { student_id: studentId, parent_id: parentId },
      { onConflict: "student_id,parent_id" },
    );
  // Table absente = migration v18 pas encore appliquée. Le rattachement par
  // `parent_id` ci-dessus suffit alors au premier parent ; on ne bloque pas
  // l'inscription pour autant.
  if (
    linkErr &&
    !linkErr.message?.toLowerCase().includes("could not find the table")
  ) {
    return linkErr.message;
  }
  return null;
}

const TABLE: Record<Kind, string> = {
  student: "student_codes",
  parent: "parent_codes",
  director: "director_codes",
  teacher: "teacher_codes",
};

/**
 * Les codes qui portent eux-mêmes le nom et l'adresse de la personne —
 * par opposition aux codes élève et parent, qui pointent vers une fiche.
 */
const SELF_DESCRIBING: Kind[] = ["director", "teacher"];

export type CodeLookup =
  | {
      ok: true;
      kind: Kind;
      /** Ce que la personne doit reconnaître avant d'aller plus loin. */
      label: string;
      schoolName: string;
      /** Email déjà connu (codes directeur) — sinon la personne le saisit. */
      email: string | null;
    }
  | { ok: false; error: string };

/**
 * Identifie un code sans rien consommer ni ouvrir de session.
 *
 * Renvoie de quoi afficher « Code valide — Amine Benali, École El Amel » :
 * la personne confirme avant de créer son compte, ce qui attrape sur-le-champ
 * un code remis au mauvais destinataire.
 */
export async function lookupCode(rawCode: string): Promise<CodeLookup> {
  try {
    const code = String(rawCode ?? "").trim().toUpperCase();
    if (!code) return { ok: false, error: "Code requis" };

    const admin = createAdminClient();

    const results = await Promise.all(
      (Object.keys(TABLE) as Kind[]).map(async (kind) => {
        const { data, error } = await admin
          .from(TABLE[kind])
          .select("*")
          .eq("code", code)
          .maybeSingle();
        // Une table absente (migration pas encore appliquée) ne doit pas
        // casser les deux autres parcours.
        const missing = error?.message
          ?.toLowerCase()
          .includes("could not find the table");
        if (error && !missing) return { kind, row: null, error: error.message };
        return { kind, row: data as any, error: null as string | null };
      }),
    );

    const hard = results.find((r) => r.error);
    if (hard?.error) return { ok: false, error: hard.error };

    const hits = results.filter((r) => r.row);
    if (hits.length === 0) return { ok: false, error: "Code invalide" };
    if (hits.length > 1) {
      return { ok: false, error: "Code ambigu — contactez votre école." };
    }

    const { kind, row } = hits[0];
    if (row.used_at) return { ok: false, error: "Code déjà utilisé" };
    if (row.expires_at && new Date(row.expires_at) < new Date()) {
      return { ok: false, error: "Code expiré" };
    }

    const { data: school } = await admin
      .from("schools")
      .select("name, is_active")
      .eq("id", row.school_id)
      .maybeSingle();

    if (!school) return { ok: false, error: "École introuvable" };
    if ((school as any).is_active === false) {
      return { ok: false, error: "Cette école est désactivée." };
    }

    if (SELF_DESCRIBING.includes(kind)) {
      return {
        ok: true,
        kind,
        label: row.full_name,
        schoolName: (school as any).name,
        email: row.email,
      };
    }

    const { data: student } = await admin
      .from("students")
      .select("full_name")
      .eq("id", row.student_id)
      .maybeSingle();

    return {
      ok: true,
      kind,
      label: (student as any)?.full_name ?? "Élève",
      schoolName: (school as any).name,
      email: null,
    };
  } catch (err) {
    const e = actionCatch(err, "lookupCode");
    return { ok: false, error: e.error };
  }
}

/**
 * Consomme le code et crée le compte avec le mot de passe choisi.
 *
 * Le code est consommé AVANT la création : deux onglets ouverts sur le même
 * code ne doivent pas produire deux comptes. Si la suite échoue, le code est
 * rendu — un échec technique ne doit pas brûler le papier remis à la famille.
 */
export async function redeemCode(
  formData: FormData,
): Promise<ActionResult<{ email: string }>> {
  try {
    const code = String(formData.get("code") ?? "").trim().toUpperCase();
    const password = String(formData.get("password") ?? "");
    const confirm = String(formData.get("password_confirm") ?? "");
    const typedEmail = String(formData.get("email") ?? "").trim().toLowerCase();

    if (!code) return actionError("Code requis.", "validate");
    if (password.length < 8) {
      return actionError("Mot de passe : 8 caractères minimum.", "validate");
    }
    if (confirm && confirm !== password) {
      return actionError("Les deux mots de passe diffèrent.", "validate");
    }

    const found = await lookupCode(code);
    if (!found.ok) return actionError(found.error, "lookup");

    // `label` est le nom de l'ENFANT pour un code parent : le compte porte le
    // nom que le parent vient de saisir, jamais celui de l'élève.
    const typedName = String(formData.get("full_name") ?? "").trim().slice(0, 80);
    if (found.kind === "parent" && !typedName) {
      return actionError("Nom requis.", "validate");
    }
    const fullName = found.kind === "parent" ? typedName : found.label;

    const email = found.email ?? typedEmail;
    if (!email.includes("@")) return actionError("Email invalide.", "validate");

    const admin = createAdminClient();
    const table = TABLE[found.kind];

    // Consommation atomique : `is("used_at", null)` fait que la seconde
    // tentative ne met à jour aucune ligne et repart les mains vides.
    const { data: claimed } = await admin
      .from(table)
      .update({ used_at: new Date().toISOString() })
      .eq("code", code)
      .is("used_at", null)
      .select("*")
      .maybeSingle();

    if (!claimed) return actionError("Code déjà utilisé.", "claim");

    const release = async () => {
      await admin.from(table).update({ used_at: null }).eq("code", code);
    };

    const row = claimed as any;

    try {
      // Un compte peut déjà exister : un parent de deux enfants réutilise son
      // adresse, et une tentative interrompue a pu en laisser un derrière.
      let userId: string | null = null;
      const { data: list } = await admin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      const existing = list?.users?.find(
        (u) => (u.email ?? "").toLowerCase() === email,
      );

      // Code enseignant : l'adresse vient du directeur, on refuse donc de
      // toucher à un compte déjà actif (voir `createTeacher`).
      if (existing && found.kind === "teacher") {
        const { data: taken } = await admin
          .from("profiles")
          .select("id")
          .eq("id", existing.id)
          .maybeSingle();
        if (taken) {
          await release();
          return actionError(
            "Cette adresse a déjà un compte. Contactez votre école.",
            "email_taken",
          );
        }
      }

      if (existing) {
        userId = existing.id;
        const { error } = await admin.auth.admin.updateUserById(userId, {
          password,
          email_confirm: true,
        });
        if (error) {
          await release();
          return actionError(error.message, "update_user");
        }
      } else {
        const { data: created, error } = await admin.auth.admin.createUser({
          email,
          password,
          // L'email est attesté par l'école, pas par un aller-retour.
          email_confirm: true,
        });
        if (error || !created?.user) {
          await release();
          return actionError(
            error?.message ?? "Création du compte impossible.",
            "create_user",
          );
        }
        userId = created.user.id;
      }

      const role = found.kind; // les quatre genres portent le nom du rôle

      const profile: Record<string, unknown> = {
        id: userId,
        email,
        full_name: fullName,
        role,
        school_id: row.school_id,
      };
      // Le compte d'un élève pointe vers sa fiche ; celui d'un parent non,
      // c'est l'élève qui porte `parent_id`.
      if (found.kind === "student") profile.student_id = row.student_id;

      const { error: profErr } = await admin
        .from("profiles")
        .upsert(profile, { onConflict: "id" });
      if (profErr) {
        await release();
        return actionError(profErr.message, "upsert_profile");
      }

      if (found.kind === "parent") {
        const linkErr = await linkParentToStudent(admin, userId!, row.student_id);
        if (linkErr) {
          await release();
          return actionError(linkErr, "link_child");
        }
      }

      // Un enseignant créé par une école y est habilité d'office : le
      // directeur qui a émis le code a déjà pris la décision. Le super-admin
      // n'intervient que pour lui en accorder une SECONDE.
      if (found.kind === "teacher") {
        const { error: schoolLinkErr } = await admin
          .from("teacher_schools")
          .upsert(
            { teacher_id: userId, school_id: row.school_id },
            { onConflict: "teacher_id,school_id" },
          );
        if (
          schoolLinkErr &&
          !schoolLinkErr.message?.toLowerCase().includes("could not find the table")
        ) {
          await release();
          return actionError(schoolLinkErr.message, "link_school");
        }
      }

      await admin
        .from(table)
        .update({ used_by: userId })
        .eq("code", code);

      return { ok: true, email };
    } catch (inner) {
      await release();
      throw inner;
    }
  } catch (err) {
    return actionCatch(err, "redeemCode");
  }
}
