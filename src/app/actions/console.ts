"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient as createUserClient } from "@/lib/supabase/server";
import { generateCode } from "@/lib/codes";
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

// ─────────────────────────────────────────────────────────────────────────────
// GESTION DES ACCÈS
//
// Ces actions existent pour une raison précise : l'opérateur doit pouvoir
// entrer dans une école pour vérifier que tout marche, et dépanner un
// directeur ou un parent qui ne peut plus se connecter. C'est un pouvoir
// réel — reprendre la main sur n'importe quel compte — et il est volontairement
// cantonné à ce fichier, derrière requireSuperAdmin().
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Remplace le mot de passe d'un compte par une suite tirée au sort, renvoyée
 * UNE fois pour que l'opérateur puisse se connecter.
 *
 * Le mot de passe n'est pas saisi dans un formulaire : il est généré. Un champ
 * de saisie invite à taper quelque chose de court et réutilisé, et la valeur
 * traverserait alors le réseau depuis le navigateur. Ici elle naît sur le
 * serveur et ne fait qu'un aller.
 */
export async function adminResetPassword(
  profileId: string,
): Promise<ActionResult<{ password: string; email: string }>> {
  try {
    await requireSuperAdmin();
    if (!profileId) return actionError("Compte requis.", "validate");

    const admin = createAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("email")
      .eq("id", profileId)
      .maybeSingle();

    const email = (profile as any)?.email as string | undefined;
    if (!email) return actionError("Compte introuvable.", "lookup");

    // Alphabet sans O/0 ni l/1 : ce mot de passe sera lu à voix haute ou
    // recopié à la main au moins une fois.
    const ALPHABET =
      "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    const bytes = randomBytes(18);
    const password = Array.from(
      bytes,
      (b) => ALPHABET[b % ALPHABET.length],
    ).join("");

    const { error } = await admin.auth.admin.updateUserById(profileId, {
      password,
    });
    if (error) return actionError(error.message, "updateUser");

    revalidateConsole();
    return { ok: true, password, email };
  } catch (err) {
    return actionCatch(err, "adminResetPassword");
  }
}

/**
 * Change l'identifiant de connexion d'un compte.
 *
 * Les deux endroits sont mis à jour : `auth.users.email`, qui sert à se
 * connecter, et `profiles.email`, qui sert à l'affichage. Les laisser diverger
 * donne une console qui affiche une adresse avec laquelle personne ne peut
 * entrer — exactement le genre de piste fausse qui coûte une soirée.
 */
export async function adminUpdateAccountEmail(
  profileId: string,
  newEmail: string,
): Promise<ActionResult> {
  try {
    await requireSuperAdmin();
    const email = String(newEmail ?? "").trim().toLowerCase();
    if (!profileId) return actionError("Compte requis.", "validate");
    if (!email.includes("@")) return actionError("Email invalide.", "validate");

    const admin = createAdminClient();

    const { error: authErr } = await admin.auth.admin.updateUserById(profileId, {
      email,
      email_confirm: true, // l'opérateur atteste de l'adresse, pas de second OTP
    });
    if (authErr) return actionError(authErr.message, "updateUser");

    const { error: profErr } = await admin
      .from("profiles")
      .update({ email })
      .eq("id", profileId);
    if (profErr) return actionError(profErr.message, "updateProfile");

    revalidateConsole();
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "adminUpdateAccountEmail");
  }
}

/**
 * Envoie un code à 6 chiffres à l'adresse du compte, pour que la personne
 * reprenne la main elle-même plutôt que de recevoir un mot de passe par
 * message. `shouldCreateUser: false` garantit qu'on ne fabrique pas un compte
 * à partir d'une faute de frappe.
 */
export async function adminSendOtp(
  profileId: string,
): Promise<ActionResult<{ email: string }>> {
  try {
    await requireSuperAdmin();
    if (!profileId) return actionError("Compte requis.", "validate");

    const admin = createAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("email")
      .eq("id", profileId)
      .maybeSingle();

    const email = (profile as any)?.email as string | undefined;
    if (!email) return actionError("Compte introuvable.", "lookup");

    // Client utilisateur : c'est lui qui déclenche le template Magic Link,
    // celui qui contient {{ .Token }}.
    const supabase = createUserClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false },
    });
    if (error) return actionError(error.message, "signInWithOtp");

    return { ok: true, email };
  } catch (err) {
    return actionCatch(err, "adminSendOtp");
  }
}

/**
 * Codes d'accès depuis la console, pour n'importe quelle école.
 *
 * Les équivalents de `director.ts` tirent l'école de la session du directeur.
 * Ici il n'y en a pas : l'école est lue sur l'élève lui-même, ce qui garantit
 * qu'un code est toujours rattaché au bon établissement même quand
 * l'opérateur travaille sur plusieurs écoles dans la même minute.
 */
async function issueCode(
  table: "student_codes" | "parent_codes",
  studentId: string,
): Promise<ActionResult<{ code: string }>> {
  const admin = createAdminClient();

  const { data: student } = await admin
    .from("students")
    .select("school_id")
    .eq("id", studentId)
    .maybeSingle();

  const schoolId = (student as any)?.school_id as string | undefined;
  if (!schoolId) return actionError("Élève introuvable.", "lookup");

  // Un seul code actif à la fois : les précédents sont consommés, sinon un
  // ancien bout de papier reste valable indéfiniment.
  await admin
    .from(table)
    .update({ used_at: new Date().toISOString() })
    .eq("student_id", studentId)
    .is("used_at", null);

  let lastErr = "";
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateCode(7);
    const { error } = await admin
      .from(table)
      .insert({ code, student_id: studentId, school_id: schoolId });
    if (!error) {
      revalidateConsole();
      return { ok: true, code };
    }
    lastErr = error.message;
  }
  return actionError(
    `Impossible de générer un code unique : ${lastErr}`,
    "insert_code",
  );
}

export async function adminGenerateStudentCode(
  studentId: string,
): Promise<ActionResult<{ code: string }>> {
  try {
    await requireSuperAdmin();
    if (!studentId) return actionError("Élève requis.", "validate");
    return await issueCode("student_codes", studentId);
  } catch (err) {
    return actionCatch(err, "adminGenerateStudentCode");
  }
}

export async function adminGenerateParentCode(
  studentId: string,
): Promise<ActionResult<{ code: string }>> {
  try {
    await requireSuperAdmin();
    if (!studentId) return actionError("Élève requis.", "validate");
    return await issueCode("parent_codes", studentId);
  } catch (err) {
    return actionCatch(err, "adminGenerateParentCode");
  }
}

/**
 * Langues d'une école : lesquelles sont proposées, laquelle par défaut.
 *
 * Écrites dans `schools.features` en FUSIONNANT avec l'existant : les
 * modules activés vivent dans le même objet, et les écraser couperait les
 * paiements d'une école parce qu'on a retiré l'anglais.
 */
export async function adminSetSchoolLanguages(
  schoolId: string,
  enabled: string[],
  defaultLocale: string,
): Promise<ActionResult> {
  try {
    await requireSuperAdmin();
    if (!schoolId) return actionError("École requise.", "validate");

    const { LOCALES, isLocale } = await import("@/lib/i18n/locales");
    // On ne garde que des langues connues, dans l'ordre de référence.
    const langs = LOCALES.filter((l) => enabled.includes(l));
    if (langs.length === 0) {
      return actionError("Gardez au moins une langue.", "validate");
    }
    if (!isLocale(defaultLocale) || !langs.includes(defaultLocale)) {
      return actionError(
        "La langue par défaut doit faire partie des langues proposées.",
        "validate",
      );
    }

    const admin = createAdminClient();
    const { data: school, error: readErr } = await admin
      .from("schools")
      .select("features")
      .eq("id", schoolId)
      .maybeSingle();
    if (readErr) return actionError(readErr.message, "read");
    if (!school) return actionError("École introuvable.", "read");

    const features = {
      ...(((school as any).features ?? {}) as Record<string, unknown>),
      languages: langs,
      defaultLanguage: defaultLocale,
    };
    const { error } = await admin
      .from("schools")
      .update({ features })
      .eq("id", schoolId);
    if (error) return actionError(error.message, "update");

    revalidatePath(`/adash/schools/${schoolId}`);
    // Les pages de l'école relisent la langue au prochain chargement.
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "adminSetSchoolLanguages");
  }
}

/**
 * Logo et réseaux sociaux d'une école (v46).
 *
 * Le logo va dans le bucket `photos` (public, comme les photos de classe),
 * sous le dossier de l'école ; son adresse dans `schools.logo_url`. Les
 * réseaux vont dans `features.socials`, FUSIONNÉS avec le reste de
 * `features` (modules, langues). Un champ vidé retire le lien ; « retirer le
 * logo » remet celui de Madrasati.
 */
export async function adminSetSchoolBranding(
  formData: FormData,
): Promise<ActionResult> {
  try {
    await requireSuperAdmin();
    const schoolId = clean(formData, "school_id");
    if (!schoolId) return actionError("École requise.", "validate");

    const { cleanUrl, SOCIAL_KEYS } = await import("@/lib/school-branding");
    const admin = createAdminClient();

    const { data: school, error: readErr } = await admin
      .from("schools")
      .select("features, logo_url")
      .eq("id", schoolId)
      .maybeSingle();
    if (readErr) return actionError(readErr.message, "read");
    if (!school) return actionError("École introuvable.", "read");

    // Réseaux : une adresse illisible est refusée, plutôt qu'enregistrée et
    // affichée comme un lien cassé.
    const socials: Record<string, string> = {};
    for (const k of SOCIAL_KEYS) {
      const raw = clean(formData, k);
      if (!raw) continue;
      const url = cleanUrl(raw);
      if (!url) return actionError(`Adresse ${k} invalide : « ${raw} ».`, "validate");
      socials[k] = url;
    }

    const update: Record<string, unknown> = {
      features: {
        ...(((school as any).features ?? {}) as Record<string, unknown>),
        socials,
      },
    };

    // Logo : nouveau fichier, ou retrait.
    const file = formData.get("logo") as File | null;
    if (formData.get("remove_logo") === "1") {
      update.logo_url = null;
    } else if (file && typeof file === "object" && file.size > 0) {
      if (!/^image\/(png|jpe?g|webp|svg\+xml)$/i.test(file.type)) {
        return actionError("Logo : PNG, JPG, WEBP ou SVG.", "validate");
      }
      if (file.size > 2 * 1024 * 1024) {
        return actionError("Logo trop lourd (2 Mo maximum).", "validate");
      }
      const ext =
        file.type === "image/svg+xml"
          ? "svg"
          : file.type.split("/")[1].replace("jpeg", "jpg");
      const key = `${schoolId}/logo-${randomBytes(6).toString("hex")}.${ext}`;
      const { error: upErr } = await admin.storage
        .from("photos")
        .upload(key, Buffer.from(await file.arrayBuffer()), {
          contentType: file.type,
          upsert: false,
        });
      if (upErr) return actionError(`Téléversement : ${upErr.message}`, "upload");
      update.logo_url = admin.storage.from("photos").getPublicUrl(key).data.publicUrl;
    }

    const { error } = await admin.from("schools").update(update).eq("id", schoolId);
    if (error) return actionError(error.message, "update");

    revalidatePath(`/adash/schools/${schoolId}`);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "adminSetSchoolBranding");
  }
}

/** Change le statut d'une demande de démonstration (v25). */
export async function adminSetDemoStatus(
  id: string,
  status: "new" | "contacted" | "done",
): Promise<ActionResult> {
  try {
    await requireSuperAdmin();
    if (!id || !["new", "contacted", "done"].includes(status)) {
      return actionError("Demande ou statut invalide.", "validate");
    }
    const { error } = await createAdminClient()
      .from("demo_requests")
      .update({ status })
      .eq("id", id);
    if (error) return actionError(error.message, "update");
    revalidatePath("/adash/demandes");
    revalidatePath("/adash");
    return { ok: true };
  } catch (err) {
    return actionCatch(err, "adminSetDemoStatus");
  }
}
