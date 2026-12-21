#!/usr/bin/env node
/**
 * École de démonstration à remettre à un directeur.
 *
 *   node scripts/create-demo-school.mjs --name="École X" --email=x@y.z \
 *     --logo=/chemin/logo.png --out="$HOME/Desktop/acces-x.txt"
 *   node scripts/seed-school.mjs --school="École X" --star="Inès Benali" --cycles --wipe
 *
 * Crée l'école (features.demo), le compte directeur (mot de passe tiré au
 * hasard, aucun changement exigé, AUCUN e-mail envoyé) et trois comptes
 * fictifs pour que Messages et Enseignants soient vivants : une élève, son
 * père, une enseignante. Les identifiants ne sont écrits QUE dans --out,
 * jamais à l'écran ni dans le dépôt. Refuse une adresse déjà utilisée.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { randomInt } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const env = {};
for (const l of readFileSync(".env.local", "utf8").split("\n")) {
  const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, ...r] = a.replace(/^--/, "").split("=");
  return [k, r.join("=")];
}));
const stop = (m) => { console.error("✗ " + m); process.exit(1); };
const { name, email, out } = args;
if (!name || !email || !out) stop("--name, --email et --out requis.");
if (out.startsWith(process.cwd())) stop("--out doit être hors du dépôt.");

const url = env.NEXT_PUBLIC_SUPABASE_URL.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
const db = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const ok = (label, { data, error }) => { if (error) stop(`${label} : ${error.message}`); return data; };

// Lisible au téléphone : ni 0/O, ni 1/l/i.
const password = () => {
  const L = "abcdefghjkmnpqrstuvwxyz", N = "23456789";
  const part = (set, n) => Array.from({ length: n }, () => set[randomInt(set.length)]).join("");
  const p = part(L, 4);
  return `${p[0].toUpperCase()}${p.slice(1)}-${part(L, 4)}-${part(N, 4)}`;
};

const slug = args.slug || email.split("@")[0].replace(/[^a-z0-9]+/gi, "-").toLowerCase();
const people = [
  { key: "director", role: "director", email, full_name: args.director || "Direction" },
  { key: "student", role: "student", email: `eleve.${slug}@demo.madrasatidz.com`, full_name: "Inès Benali" },
  { key: "parent", role: "parent", email: `parent.${slug}@demo.madrasatidz.com`, full_name: "Samir Benali" },
  { key: "teacher", role: "teacher", email: `enseignant.${slug}@demo.madrasatidz.com`, full_name: "Mme Hadjadj" },
];
if (ok("écoles", await db.from("schools").select("id").eq("name", name)).length) stop("Cette école existe déjà.");
if (ok("comptes", await db.from("profiles").select("id").in("email", people.map((p) => p.email))).length) stop("Adresse déjà utilisée.");

const features = { demo: true, parentAccounts: true, secondParent: false };
for (const m of ["exams","grades","photos","canteen","absences","homework","messages","payments","schedule","remedials","announcements"]) features[m] = true;
const school = ok("école", await db.from("schools").insert({ name, is_active: true, features }).select("id").single());

if (args.logo) {
  const key = `${school.id}/logo-demo.png`;
  ok("logo", await db.storage.from("photos").upload(key, readFileSync(args.logo), { contentType: "image/png" }));
  ok("logo", await db.from("schools").update({ logo_url: db.storage.from("photos").getPublicUrl(key).data.publicUrl }).eq("id", school.id));
}

const CLASS = "5ème année primaire";
const cls = ok("classe", await db.from("classes").insert({ school_id: school.id, name: CLASS, level: "Primaire" }).select("id").single());
const student = ok("élève", await db.from("students").insert({
  school_id: school.id, full_name: "Inès Benali", class_id: cls.id, class_name: CLASS,
  date_of_birth: `${new Date().getFullYear() - 10}-03-14`,
}).select("id").single());

for (const p of people) {
  p.password = password();
  p.id = ok(p.key, await db.auth.admin.createUser({ email: p.email, password: p.password, email_confirm: true })).user.id;
  ok(p.key, await db.from("profiles").upsert({
    id: p.id, email: p.email, full_name: p.full_name, role: p.role, school_id: school.id,
    ...(p.key === "student" ? { student_id: student.id } : {}),
  }));
}
const id = (k) => people.find((p) => p.key === k).id;
ok("parent", await db.from("students").update({ parent_id: id("parent") }).eq("id", student.id));
ok("parent", await db.from("student_parents").upsert({ student_id: student.id, parent_id: id("parent") }));
ok("enseignante", await db.from("teacher_schools").insert({ teacher_id: id("teacher"), school_id: school.id }));
ok("enseignante", await db.from("teacher_assignments").insert(
  ["Arabe", "Mathématiques", "Éveil scientifique", "Éducation islamique", "Histoire-Géographie"]
    .map((subject) => ({ teacher_id: id("teacher"), school_id: school.id, class_id: cls.id, subject }))));

const label = { director: "DIRECTION", student: "ÉLÈVE (fictive)", parent: "PARENT (fictif)", teacher: "ENSEIGNANTE (fictive)" };
writeFileSync(out, `${name} — accès de démonstration\nhttps://www.madrasatidz.com/login\n\n` +
  people.map((p) => `${label[p.key]}\n  E-mail : ${p.email}\n  Mot de passe : ${p.password}\n`).join("\n"), { mode: 0o600 });
console.log(`✓ « ${name} » créée, 4 comptes. Identifiants dans ${out}`);
