#!/usr/bin/env node
/**
 * Vérifie qu'un projet Supabase a bien reçu les 14 migrations.
 *
 *   node scripts/check-supabase.mjs
 *
 * Lit `.env.local`. Ne modifie rien : uniquement des lectures. À lancer juste
 * après avoir basculé les clés, AVANT de supprimer l'ancien projet.
 */
import { readFileSync } from "node:fs";

function loadEnv(path = ".env.local") {
  const out = {};
  try {
    for (const line of readFileSync(path, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {}
  return out;
}

const env = { ...loadEnv(), ...process.env };
// Le dashboard Supabase affiche l'URL de l'API avec le suffixe `/rest/v1/`.
// Collée telle quelle, elle produit des appels vers /rest/v1/rest/v1/… ;
// on la normalise plutôt que de laisser l'erreur se manifester plus tard.
const RAW_URL = (env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
const URL_ = RAW_URL.replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
const KEY = env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) {
  console.error("NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY requis.");
  process.exit(1);
}
if (URL_ !== RAW_URL.replace(/\/+$/, "")) {
  console.log(`! NEXT_PUBLIC_SUPABASE_URL contient « /rest/v1 » : à retirer.`);
  console.log(`  Attendu : ${URL_}\n`);
}

const H = { apikey: KEY, Authorization: `Bearer ${KEY}` };

console.log(`Projet : ${URL_}\n`);

// Préflight : distinguer un projet injoignable d'un schéma incomplet. Sans
// cela, un projet en pause ou une mauvaise clé affiche 25 « migrations
// manquantes », ce qui envoie chercher au mauvais endroit.
{
  const probe = await fetch(`${URL_}/rest/v1/`, { headers: H });
  if (!probe.ok) {
    const body = (await probe.text()).slice(0, 200).replace(/\s+/g, " ");
    if (/paused/i.test(body)) {
      console.error("✗ Projet en pause — réactive-le dans le dashboard Supabase.");
    } else if (/Invalid API key/i.test(body)) {
      console.error(
        "✗ Clé refusée. La clé et l'URL doivent venir du MÊME projet :\n" +
          "  Settings → API Keys, en vérifiant le projet dans le fil d'Ariane.",
      );
    } else {
      console.error(`✗ Projet injoignable (HTTP ${probe.status}) : ${body}`);
    }
    process.exit(1);
  }
}

/** [libellé, chemin REST, migration qui l'apporte] */
const CHECKS = [
  ["schools", "schools?select=id&limit=1", "schema"],
  ["profiles", "profiles?select=id&limit=1", "schema"],
  ["students", "students?select=id&limit=1", "schema"],
  ["students.class_name", "students?select=class_name&limit=1", "schema"],
  ["payments", "payments?select=id&limit=1", "schema"],
  ["messages", "messages?select=id&limit=1", "v10"],
  ["classes", "classes?select=id&limit=1", "v2"],
  ["schedules", "schedules?select=id&limit=1", "v2"],
  ["absences", "absences?select=id&limit=1", "v2"],
  ["schools.is_active", "schools?select=is_active&limit=1", "v2"],
  ["schools.features", "schools?select=features&limit=1", "v2"],
  ["student_codes", "student_codes?select=code&limit=1", "v3 / v9"],
  ["homework", "homework?select=id&limit=1", "v3"],
  ["canteen_menus", "canteen_menus?select=id&limit=1", "v4"],
  ["exams", "exams?select=id&limit=1", "v7"],
  ["remedials", "remedials?select=id&limit=1", "v7"],
  ["photos", "photos?select=id&limit=1", "v7"],
  ["students.avatar_url", "students?select=avatar_url&limit=1", "v8"],
  ["students.is_active", "students?select=is_active&limit=1", "v11"],
  ["announcements", "announcements?select=id&limit=1", "v12"],
  ["parent_codes", "parent_codes?select=code&limit=1", "v13"],
  ["schools.nif / rc", "schools?select=nif,rc&limit=1", "v14"],
  ["payments.receipt_no", "payments?select=receipt_no,method,note&limit=1", "v14"],
];

let failures = 0;

for (const [label, path, mig] of CHECKS) {
  const res = await fetch(`${URL_}/rest/v1/${path}`, { headers: H });
  if (res.ok) {
    console.log(`  ok    ${label}`);
  } else {
    failures += 1;
    const body = await res.text();
    const short = body.slice(0, 90).replace(/\s+/g, " ");
    console.log(`  MANQUE ${label}  (migration ${mig})  ${short}`);
  }
}

// Les deux buckets de stockage, créés par la migration v7.
const bucketsRes = await fetch(`${URL_}/storage/v1/bucket`, { headers: H });
if (bucketsRes.ok) {
  const names = (await bucketsRes.json()).map((b) => b.name);
  for (const want of ["avatars", "photos"]) {
    if (names.includes(want)) console.log(`  ok    bucket ${want}`);
    else {
      failures += 1;
      console.log(`  MANQUE bucket ${want}  (migration v7)`);
    }
  }
} else {
  failures += 1;
  console.log(`  MANQUE storage  ${(await bucketsRes.text()).slice(0, 90)}`);
}

// next_receipt_no() ne fait qu'un COUNT : l'appeler ne consomme aucun numéro.
const rpc = await fetch(`${URL_}/rest/v1/rpc/next_receipt_no`, {
  method: "POST",
  headers: { ...H, "Content-Type": "application/json" },
  body: JSON.stringify({ p_school_id: "00000000-0000-0000-0000-000000000000" }),
});
if (rpc.ok) console.log("  ok    next_receipt_no()");
else {
  failures += 1;
  console.log(`  MANQUE next_receipt_no()  (migration v14)  ${(await rpc.text()).slice(0, 90)}`);
}

console.log(
  failures === 0
    ? "\nSchéma complet. Le projet peut recevoir l'application."
    : `\n${failures} élément(s) manquant(s) — applique les migrations citées avant de basculer.`,
);
process.exit(failures === 0 ? 0 : 1);
