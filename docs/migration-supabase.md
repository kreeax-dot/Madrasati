# Basculer Madrasati vers un autre compte Supabase

> Objectif : sortir Madrasati du compte qui héberge MS-RENT et 2arcars, pour
> libérer ton quota de 2 projets gratuits et remettre 2arcars en ligne.

---

## Avant de commencer : lis ces trois points

**1. Le transfert intégré ne marche PAS entre deux comptes.**
La doc Supabase exige « *You use the same account in both organizations* ».
Le bouton « Transfer project » sert à déplacer un projet entre deux
organisations **du même compte**. Pour aller vers un compte différent, il
faut **recréer** le projet et rejouer le schéma. C'est ce que fait ce guide.

**2. Le nouveau compte doit être vraiment séparé.**
Autre adresse email, et surtout : ne t'ajoute PAS comme Owner ou Administrator
de l'ancienne organisation depuis ce compte. Le quota de 2 projets gratuits
se compte « *across all organizations where you are an Owner or Administrator* » —
si les deux comptes se croisent, tu n'auras rien gagné.

**3. Tout ce qui existe aujourd'hui dans Madrasati sera perdu.**
Comptes de test, élèves de démo, photos. C'est voulu et c'est même sain :
tu repars propre avant la livraison. **Si tu as des données réelles à garder,
arrête-toi et va voir la section « Variante : garder les données » en bas.**

---

## Étape 1 — Créer le nouveau projet

1. Nouveau compte Supabase avec une autre adresse email.
2. New project. Nom : `madrasati`.
3. **Région : choisis l'Europe — Paris (`eu-west-3`) ou Francfort (`eu-central-1`).**
   C'est le plus proche de l'Algérie pour la latence, et ça te donne la réponse
   « données hébergées en UE » face à un directeur qui pose la question.
   ⚠️ **Une région ne se change jamais après coup** — ni par transfert, ni
   autrement. C'est le seul choix irréversible de toute cette procédure.
4. Note le mot de passe Postgres que Supabase te fait choisir : il ne
   s'affiche qu'une fois.

## Étape 2 — Rejouer les migrations, dans l'ordre

SQL Editor → nouvelle requête → colle le contenu, Run. **Une par une, dans
cet ordre.** Chaque fichier est idempotent, donc une erreur n'est jamais
fatale : tu corriges et tu relances.

```
supabase/schema.sql
supabase/migration_v2.sql
supabase/migration_v3.sql
supabase/migration_v4.sql
supabase/migration_v5.sql
supabase/migration_v6.sql
supabase/migration_v7.sql
supabase/migration_v8.sql
supabase/migration_v9.sql
supabase/migration_v10.sql
supabase/migration_v11.sql
supabase/migration_v12.sql
supabase/migration_v13.sql
supabase/migration_v14.sql
```

`migration_v7.sql` crée aussi les buckets de stockage `avatars` et `photos`
et leurs politiques — rien à faire à la main côté Storage.

Après la dernière, vérifie dans **Table Editor** que tu vois bien :
`schools`, `profiles`, `students`, `classes`, `payments`, `messages`,
`absences`, `schedules`, `homework`, `exams`, `remedials`, `photos`,
`canteen_menus`, `student_codes`, `parent_codes`, `announcements`.

Et que `schools` possède bien les colonnes `nif` et `rc`, et `payments` les
colonnes `receipt_no` et `method` (ajoutées par la v14).

S'il en manque une, c'est que la migration correspondante n'est pas passée.

## Étape 3 — Reconfigurer l'authentification

Ces réglages ne sont PAS dans les fichiers SQL, ils sont propres au projet.
Si tu les oublies, les inscriptions par code tomberont en panne.

**a. Template email « Magic Link »**
Authentication → Emails → Magic Link. Le corps doit contenir
`{{ .Token }}` (le code à 6 chiffres), **pas** `{{ .ConfirmationURL }}`.
Les deux parcours OTP (inscription élève, inscription parent, mot de passe
oublié) passent tous par ce template.

**b. Expiration de l'OTP**
Authentication → URL Configuration → OTP Expiry : **≥ 600 secondes**
(3600 = 1 h par défaut, c'est très bien).

**c. URLs autorisées**
Authentication → URL Configuration → Site URL et Redirect URLs : mets
l'URL Vercel de production, et `http://localhost:3000` pour le dev.

## Étape 4 — Récupérer les clés

Project Settings → API. Tu as besoin de trois valeurs :

| Clé Supabase | Variable d'environnement |
|---|---|
| Project URL | `NEXT_PUBLIC_SUPABASE_URL` |
| `anon` `public` | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| `service_role` `secret` | `SUPABASE_SERVICE_ROLE_KEY` |

⚠️ La clé `service_role` contourne toute la RLS. Elle ne va **jamais** dans
une variable `NEXT_PUBLIC_*`, jamais dans le dépôt Git.

## Étape 5 — Mettre à jour les deux environnements

**En local** — `.env.local` à la racine (ce fichier n'est pas versionné) :

```
NEXT_PUBLIC_SUPABASE_URL=https://<nouveau-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<nouvelle anon key>
SUPABASE_SERVICE_ROLE_KEY=<nouvelle service role key>
```

**Sur Vercel** — Project Settings → Environment Variables. Remplace les trois,
**pour Production ET Preview**. Puis redéploie : les variables ne sont lues
qu'au build, un simple refresh ne suffit pas.

## Étape 6 — Recréer le super admin et la première école

La base est vide, y compris `auth.users`. Il n'y a donc plus aucun compte.

1. Authentication → Users → Add user → ton email + un mot de passe,
   et coche **Auto Confirm User**.
2. Copie l'UUID de l'utilisateur créé.
3. SQL Editor :

```sql
insert into public.profiles (id, email, full_name, role)
values ('<UUID-copié>', '<ton-email>', '<Ton Nom>', 'super_admin')
on conflict (id) do update set role = 'super_admin';
```

4. Connecte-toi sur l'app → `/admin` → crée l'école et son directeur.

## Étape 7 — Vérifier que tout marche

Déroule ce parcours en entier avant de dire que c'est bon :

- [ ] Connexion super admin → `/admin` affiche les écoles
- [ ] Création d'une école + d'un directeur
- [ ] Connexion directeur → le dashboard s'affiche
- [ ] Création d'une classe
- [ ] Création d'un élève → un code élève est généré
- [ ] Fiche élève → « Générer un code parent » renvoie bien un code
- [ ] `/login` → onglet « J'ai un code » → le code parent affiche le nom de l'enfant
- [ ] L'OTP arrive par email **avec un code à 6 chiffres, pas un lien**
- [ ] Compte parent créé → le parent voit son enfant dans `/students`
- [ ] Upload d'une photo de classe → elle s'affiche dans la galerie
- [ ] `/payments` → « Générer un échéancier » crée bien les lignes attendues
- [ ] Encaisser une échéance → un numéro de reçu `2026-0001` est attribué
- [ ] Le badge de version en haut lit `v23 · <sha>`

## Étape 8 — Libérer l'ancien projet

Seulement une fois que la case « Vérifier » est entièrement cochée :
supprime (ou laisse en pause) l'ancien projet Madrasati sur le compte
principal, puis **réactive 2arcars**. Ton client est en ligne.

---

## Variante : garder les données existantes

Uniquement si l'ancien projet contient des données réelles que tu ne peux pas
perdre. Sinon, saute cette section — repartir propre est plus simple et plus sûr.

```bash
# 1. Dump de l'ancien (connection string dans Settings → Database)
pg_dump "postgresql://postgres:<mdp>@db.<ancien-ref>.supabase.co:5432/postgres" \
  --clean --if-exists --quote-all-identifiers \
  --schema=public --schema=auth \
  --file=madrasati-dump.sql

# 2. Restauration sur le nouveau (APRÈS avoir rejoué les migrations)
psql "postgresql://postgres:<mdp>@db.<nouveau-ref>.supabase.co:5432/postgres" \
  --file=madrasati-dump.sql
```

Trois pièges :

- **Le schéma `auth`** porte les comptes. Sans lui, tout le monde doit
  recréer son compte. Avec lui, tu peux hériter de conflits d'ID — à ne
  tenter que si tu as vraiment des utilisateurs réels.
- **Les fichiers du Storage ne sont pas dans le dump.** Il faut les
  retélécharger de l'ancien bucket et les repousser dans le nouveau. Les
  URLs publiques contiennent la référence du projet, donc les
  `avatar_url` / `photos.url` déjà en base pointeront vers l'ancien
  projet : il faut les réécrire.
- **Les mots de passe sont des hashes** liés au projet. Dans le doute,
  fais faire un « mot de passe oublié » à tout le monde.

```sql
-- Réécriture des URLs de stockage après copie des fichiers
update public.students
   set avatar_url = replace(avatar_url, '<ancien-ref>', '<nouveau-ref>')
 where avatar_url like '%<ancien-ref>%';

update public.photos
   set url = replace(url, '<ancien-ref>', '<nouveau-ref>')
 where url like '%<ancien-ref>%';
```

---

## À retenir pour plus tard

Le plan gratuit **met le projet en pause après 7 jours d'inactivité** et
**n'inclut aucune sauvegarde**. C'est acceptable tant que Madrasati n'a pas
d'école réelle dessus. **Le jour où tu livres l'école pilote, il faut passer
ce projet en Pro** (25 $/mois) — des données scolaires sans backup, et une
app qui s'éteint parce que personne ne s'est connecté pendant les vacances,
ce n'est pas tenable devant un client.
