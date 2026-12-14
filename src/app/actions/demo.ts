"use server";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerLocale } from "@/lib/i18n/server";

/**
 * Demande de démonstration envoyée depuis le site public.
 *
 * 1. Validation et filtre anti-robots (champ piège invisible, longueurs
 *    bornées, une seule demande par adresse toutes les dix minutes).
 * 2. Enregistrement dans `demo_requests` (migration v25) : c'est la source
 *    de vérité, visible dans la console super-admin.
 * 3. Email de prévenance, SI Resend est configuré (variables
 *    `RESEND_API_KEY` et `DEMO_NOTIFY_EMAIL` sur Vercel). L'adresse de
 *    réception vit dans une variable d'environnement, pas dans le code : le
 *    dépôt peut être public.
 *
 * Un email qui échoue ne fait jamais échouer la demande : elle est déjà
 * enregistrée, et c'est elle qui compte.
 *
 * Renvoie des CLÉS de message, traduites par le formulaire.
 */
export type DemoResult =
  | { ok: true }
  | { ok: false; error: "required" | "contact" | "email" | "server" };

const cut = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "").trim().slice(0, max);

export async function submitDemoRequest(formData: FormData): Promise<DemoResult> {
  try {
    // Champ piège : invisible pour un humain, rempli par les robots. On
    // répond « reçu » sans rien enregistrer, pour ne rien leur apprendre.
    if (cut(formData.get("website"), 200)) return { ok: true };

    const row = {
      school_name: cut(formData.get("school_name"), 160),
      contact_name: cut(formData.get("contact_name"), 120),
      role: cut(formData.get("role"), 80) || null,
      email: cut(formData.get("email"), 160).toLowerCase() || null,
      phone: cut(formData.get("phone"), 40) || null,
      city: cut(formData.get("city"), 80) || null,
      school_kind: cut(formData.get("school_kind"), 40) || null,
      students: cut(formData.get("students"), 40) || null,
      message: cut(formData.get("message"), 2000) || null,
      locale: getServerLocale(),
    };

    if (!row.school_name || !row.contact_name) return { ok: false, error: "required" };
    if (!row.email && !row.phone) return { ok: false, error: "contact" };
    if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) {
      return { ok: false, error: "email" };
    }

    const admin = createAdminClient();

    // Double clic, page rechargée : une seule demande par contact et par
    // tranche de dix minutes.
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const dupQuery = admin
      .from("demo_requests")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since);
    const { count: dup } = row.email
      ? await dupQuery.eq("email", row.email)
      : await dupQuery.eq("phone", row.phone!);
    if ((dup ?? 0) > 0) return { ok: true };

    const { error } = await admin.from("demo_requests").insert(row);
    if (error) {
      console.error("[demo] insert:", error.message);
      return { ok: false, error: "server" };
    }

    await notifyByEmail(row).catch((err) =>
      console.warn("[demo] email non envoyé :", err),
    );
    return { ok: true };
  } catch (err) {
    console.error("[demo] inattendu :", err);
    return { ok: false, error: "server" };
  }
}

async function notifyByEmail(row: Record<string, string | null>) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.DEMO_NOTIFY_EMAIL;
  if (!key || !to) return;

  const host = headers().get("host") ?? "madrasatidz.com";
  const lines = [
    ["École", row.school_name],
    ["Type", row.school_kind],
    ["Contact", row.contact_name],
    ["Fonction", row.role],
    ["Email", row.email],
    ["Téléphone", row.phone],
    ["Ville", row.city],
    ["Effectif", row.students],
    ["Message", row.message],
    ["Langue", row.locale],
  ].filter(([, v]) => v);
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.DEMO_FROM_EMAIL ?? "Madrasati <onboarding@resend.dev>",
      to: [to],
      reply_to: row.email ?? undefined,
      subject: `Demande de démo — ${row.school_name}`,
      text: lines.map(([k, v]) => `${k} : ${v}`).join("\n"),
      html:
        `<h2 style="font-family:sans-serif;color:#1E3A7B">Nouvelle demande de démonstration</h2>` +
        `<table style="font-family:sans-serif;font-size:14px">` +
        lines
          .map(
            ([k, v]) =>
              `<tr><td style="padding:4px 12px 4px 0;color:#6B6B72">${k}</td><td style="padding:4px 0">${esc(String(v))}</td></tr>`,
          )
          .join("") +
        `</table><p style="font-family:sans-serif;font-size:13px"><a href="https://${host}/adash/demandes">Voir dans la console</a></p>`,
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}
