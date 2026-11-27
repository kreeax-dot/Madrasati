#!/usr/bin/env node
/**
 * Crée (ou promeut) un compte super-admin, celui qui ouvre la console /adash.
 *
 *   node scripts/create-super-admin.mjs --email=toi@exemple.com --password=... --name="Ton Nom"
 *
 * Remplace la manipulation en trois temps du guide — créer l'utilisateur dans
 * Authentication, copier l'UUID, l'insérer à la main dans `profiles` — où une
 * erreur de copie donne un compte qui se connecte mais n'a aucun rôle.
 *
 * Si l'email existe déjà, le compte est simplement promu super-admin.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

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
const URL_ = (env.NEXT_PUBLIC_SUPABASE_URL ?? "")
  .trim()
  .replace(/\/+$/, "")
  .replace(/\/rest\/v1$/, "");
const KEY = env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) {
  console.error("NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY requis.");
  process.exit(1);
}

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...rest] = a.replace(/^--/, "").split("=");
    return [k, rest.join("=") || true];
  }),
);

const email = args.email;
const password = args.password;
const fullName = args.name ?? "Super Admin";

if (!email || !password) {
  console.error(
    "Usage : node scripts/create-super-admin.mjs --email=… --password=… [--name=…]",
  );
  process.exit(1);
}
// Garde-fou : une commande d'exemple se copie-colle telle quelle, et ce
// compte ouvre la console de TOUTES les écoles sur une URL publique. Un
// `ton@email.com / TonMotDePasse` créé par mégarde est une porte d'entrée
// dont l'identifiant est écrit dans la documentation.
const PLACEHOLDERS = [
  "ton@email.com",
  "toi@exemple.com",
  "vous@exemple.com",
  "tonmotdepasse",
  "motdepasse",
  "password",
  "ton nom",
  "votre nom",
];
const looksLikePlaceholder =
  PLACEHOLDERS.includes(String(email).toLowerCase()) ||
  PLACEHOLDERS.includes(String(password).toLowerCase()) ||
  /@(exemple|example)\.(com|fr)$/i.test(String(email));

if (looksLikePlaceholder) {
  console.error(
    "✗ Ce sont les valeurs d'exemple de la documentation, pas les tiennes.\n" +
      "  Remplace --email et --password par ton vrai email et un mot de passe\n" +
      "  que toi seul connais. Ce compte donne accès à toutes les écoles.",
  );
  process.exit(1);
}

if (String(password).length < 12) {
  console.error(
    "Mot de passe : 12 caractères minimum pour un compte qui ouvre la console.",
  );
  process.exit(1);
}

const db = createClient(URL_, KEY, { auth: { persistSession: false } });

const { data: created, error } = await db.auth.admin.createUser({
  email,
  password,
  email_confirm: true, // pas d'OTP à valider pour le compte opérateur
});

let userId = created?.user?.id;
if (error) {
  const { data: list } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
  userId = list?.users?.find((u) => u.email === email)?.id;
  if (!userId) {
    console.error(`✗ ${error.message}`);
    process.exit(1);
  }
  console.log("· compte existant — promotion en super-admin");
} else {
  console.log("✓ compte créé");
}

// `school_id` reste null : un super-admin n'appartient à aucune école, et la
// console ne lui en demande pas.
const { error: profileErr } = await db.from("profiles").upsert({
  id: userId,
  email,
  full_name: fullName,
  role: "super_admin",
});
if (profileErr) {
  console.error(`✗ profil : ${profileErr.message}`);
  process.exit(1);
}

console.log(`✓ profil super-admin\n\n  Connexion : ${URL_.replace(/^https:\/\/([^.]+).*/, "$1")} → /adash/login\n  Email     : ${email}\n`);
