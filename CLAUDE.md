# Madrasati — Project Memory for Claude Code

Read this file FIRST when a new Claude Code session opens on this
project. It's the compressed context handoff from the previous machine.

---

## Project

Mobile-first PWA (Next.js 14 App Router + TypeScript + Tailwind + Supabase)
for small private schools and daycares in Algeria. Multi-tenant via
`school_id`. Roles: `super_admin`, `director`, `teacher`, `parent`, `student`.

- Live: deployed on Vercel from `main`, auto-deploy on push.
- Repo: https://github.com/kreeax-dot/Madrasati
- Current version: **v70** (see `src/lib/version.ts` for the changelog).
- Ce qui est **volontairement** reporté (nav desktop horizontale, exports,
  WhatsApp) est dans `docs/backlog.md`. Ne rien y implémenter sans demande
  explicite.

## Identité visuelle (v40, reprise en v51) — « le cahier »

Charte de Nour, dessinée avec Claude Design, puis enrichie en v51 par la
direction artistique du nouveau site (maquette « Madrasati 2 », inspirée de
Duolingo mais avec NOS couleurs). Tout nouvel écran la respecte.

- **v51, ce qui a changé** : papier CHAUD `#FAF8F3` et traits `#E6E1D6` /
  `#D3CCBC` (la règle v44 « gris neutres » est abandonnée : Nour a choisi
  cette D.A) ; boutons « autocollant » (`.btn-*` : 12 px, gras 700, tranche
  de 3 px dessous qui disparaît à l'appui, casse normale dans l'app) ;
  titres en **Nunito 800** (`.page-title`, `.section-heading`, classe
  `font-display`) — jamais pour le texte courant ; cartes cliquables
  `.card-hover` en autocollant ; `font-bold` vaut de nouveau 700.
  Les crayons des matières sont ceux du site (`--c-*` de `app/site.css`).

- **Logo (v52)** : `components/brand/Logo.tsx` (`LogoMark`, `Logo`), dessiné
  en HTML : carré encre aux coins adoucis (20 %) avec une tranche dessous
  (7 %, `flat` pour la retirer), marge rouge, « m » et nom en Nunito 900, le
  point du « i » est un carré jaune `#F2B200` (le jaune ne sert qu'à ça).
  Même dessin dans `app/site.css` (`.logo-*`) et dans l'animation de
  lancement (`components/brand/AppSplash.tsx`, CSS dans `globals.css`, une
  fois par session). Fichiers PNG, icônes, bannières, polices et charte :
  `docs/kit-marque-v51/` ; sources des rendus : `docs/logo-v51/*.html`.
  Icône d'app = carré encre plein (le système l'arrondit). 24 px minimum.
- **Couleurs** : encre `#1E3A7B` (titres, actif), bleu `#2747D9` (boutons,
  liens), marge `#D2432F` **seulement l'urgent** (impayé, retard, examen),
  Séyès `#DCE5F3` (sélection, en cours), fond `#FAF8F3` (classe `papier`),
  crème `#F5F1E8` (`creme`), trait `#E6E1D6` (`trait`, foncé `trait-d`).
  Classes Tailwind : `encre`, `bleu`, `marge`, `marge-bg`, `seyes`, `papier`,
  `trait`, `texte`, `texte-2`. Les échelles `slate`, `brand` et `red` sont
  REDÉFINIES dans `tailwind.config.ts` sur ces valeurs.
- **Police** : IBM Plex Sans + IBM Plex Sans Arabic (texte), Nunito (titres,
  latin seulement : l'arabe retombe sur Plex Arabic), Plex Mono (codes),
  EMBARQUÉES via @fontsource (`app/layout.tsx`) — jamais next/font/google : le
  téléchargement chez Google pendant le build a fait échouer le premier
  déploiement v40. Titre de page `.page-title` (Nunito 800, 28 px, encre),
  section `.section-heading` (Nunito 800, 18 px), étiquette 12 capitales
  +0.08em (`.section-title`).
- **Formes** : boutons 12 px, champs 10 px, cartes 8 px (`.card` = blanc +
  trait 1,5 px, sans ombre ; `.card-hover` ajoute la tranche autocollant).
  Jamais de dégradé, de rond décoratif, de flou ni d'ombre colorée. Étiquettes
  rectangulaires (`.badge-*`), pas de pilules.
- **Icônes** : lucide en trait 1,6, couleur encre ; UNE icône par module
  (`lib/features.ts` et `nav-items.ts` doivent rester d'accord).
- **Couleur des matières** : `lib/subject-color.ts` + `SubjectDot` /
  `SubjectLabel`. Petit carré seulement, jamais en fond.
- **Papier ligné** (`.paper-ruled`) : logo, icône, connexion, états vides.
  Jamais derrière une liste ou un tableau.

## Important commands

```bash
npm run dev      # local dev
npx tsc --noEmit # typecheck (always run before pushing)
npm run build    # production build
```

Never skip `npx tsc --noEmit` + `next build` before `git push` — Vercel
auto-deploys and a broken main costs an incident.

## Deploy workflow

Every change: edit → tsc → build → commit → `git push origin main`.
Vercel picks it up within ~60s. The header badge reads
`vX · <7-char-sha>` so you can confirm the right build is live
(director only; hidden for students/parents by design).

**Bump `APP_VERSION` in `src/lib/version.ts` AND the `VERSION` constant
in `public/sw.js` on every release.** Both need to match — the SW uses
it to nuke old caches on activate, which is how PWA clients get the new
build without manual intervention.

## Supabase

- Service-role key is set on Vercel as `SUPABASE_SERVICE_ROLE_KEY`.
- All director-side write actions go through `adminWriter()` in
  `src/app/actions/director.ts`, which falls back to the user-scoped
  client if the service role key is missing (idempotent safety net).
- RLS is enabled everywhere but we don't rely on it alone for writes —
  server actions always double-check the school via `getSchoolId()`.

### Migrations

All in `supabase/`. Apply in order in the Supabase SQL Editor. Each is
idempotent (safe to re-run). After any `ALTER TABLE` we always
`notify pgrst, 'reload schema'` so PostgREST picks up the change
without a restart.

| # | Purpose |
|---|---|
| schema.sql | Base: schools, profiles, students, payments, messages |
| v2 | Super admin, classes, schedules, absences, is_active, features |
| v3 | Student codes, homework, profiles.student_id |
| v4 | Canteen + public.* helper functions (current_role_value, etc.) |
| v5 | (user-written) anti-escalation trigger on profiles |
| v6 | School integrity repair (is_active backfill, FK fixes) |
| v7 | Exams + remedials + photos + storage buckets + RLS |
| v8 | students.avatar_url if missing |
| v9 | student_codes table if missing |
| v10 | messages table if missing |
| v11 | students.is_active for disable-account flow |
| v12 | announcements table (school-wide broadcast) |
| v13 | parent_codes (comptes parents) + index students.parent_id |
| v14 | schools.nif/rc, payments.receipt_no/method, next_receipt_no(), index |
| v15 | GRANT anon/authenticated/service_role sur public (+ RLS forcée) |
| v16 | director_codes — activation du compte directeur par code |
| v17 | messages.allow_reply + features.parentAccounts |
| v18 | student_parents (2 parents/élève) + policies additives co-parent |
| v19 | Cloisonnement des familles : students/payments/absences_select |
| v20 | grades — notes sur 20, trimestres, coefficients + RLS |
| v21 | rôle teacher, teacher_schools / _assignments / _codes, activity_log |
| v22 | announcements.class_id (annonce de classe) + announcements_select qualifiée |
| v23 | photos_select qualifiée : chaque famille ne voit que ses photos |
| v24 | storage : plus de policy de lecture ouverte (on ne liste plus les fichiers) |
| v25 | demo_requests — demandes de démonstration du site public |
| v26 | push_subscriptions — téléphones abonnés aux notifications (Web Push) |

(v40 n'a pas de migration : c'est une refonte visuelle seule.)

If a user reports `PGRST204` (column missing) or `PGRST205` (table missing),
the fix is almost always "apply the migration you haven't run yet".

If EVERY table answers `42501 permission denied` with a hint like
`GRANT SELECT ON public.schools TO service_role`, the migrations ARE applied —
the new project simply never granted the API roles anything on `public`.
That's migration v15. Recent Supabase projects no longer do it by default.

### Activation des comptes (depuis v25)

Personne ne choisit le mot de passe de quelqu'un d'autre. La création d'un
accès — directeur, élève ou parent — émet un **code à usage unique**, remis
de la main à la main. Le compte naît à la première connexion, quand la
personne choisit son propre mot de passe (`src/app/actions/redeem.ts`,
onglet « J'ai un code » sur `/login`).

Il n'y a plus d'OTP dans ce parcours : le code EST la preuve d'autorisation,
puisqu'il vient de l'école. L'OTP reste pour « mot de passe oublié », où il
n'y a plus de code et où la seule preuve disponible est l'adresse email.

Conséquence : la justesse de l'email n'est vérifiée par personne d'autre que
celui qui la saisit. Une faute de frappe ne bloque pas l'inscription, elle
bloque la récupération plus tard — d'où la correction d'adresse dans la
console (page Comptes → ⚙️).

### Email templates (operator config, one-time)

The OTP flow (password reset) uses
`signInWithOtp` + `verifyOtp({type:'email'})` which triggers the
**Magic Link** email template. That template MUST contain
`{{ .Token }}` (6-digit code), NOT `{{ .ConfirmationURL }}`.

OTP expiry is controlled by Auth → URL Configuration → "OTP Expiry".
Keep it ≥ 600 seconds (default 3600 = 1h is fine).

## Architecture — do's and don'ts

**DO**

- Server actions must **never throw** — return `{ ok, error, step, details }`
  structured results. A throwing action + `revalidatePath` = Next.js
  "Server Components render" digest error with no useful info.
- Resolve FK relations with separate batched queries (`.in("id", [...])`),
  NOT with embedded Supabase join syntax (`students(full_name)`) in
  pages — embedded joins silently null-out when FKs don't resolve and
  cause the exact bugs we've chased for weeks.
- Use `st()` (server-side) or `useTranslation()` (client) for every
  visible string. Dictionary is in `src/lib/i18n/dictionary.ts`.
  FR + AR + EN (`lib/i18n/en.ts`), RTL auto-applied via `<html dir>`.
  Toute nouvelle clé s'ajoute dans LES TROIS (une clé absente retombe sur
  le français). Dates : `formatDate(v, locale)`, `localeTag()`, `timeAgo()`.
- For media uploads, use the user-scoped client when possible; upload is
  always best-effort (wrap in try/catch, swallow, log). Never block the
  primary action on a storage failure.

**DON'T**

- Never write `or school_id = current_school_id()` in a SELECT policy without
  qualifying the role. `current_school_id()` renvoie l'école du compte
  connecté, parent et élève compris : la condition est alors vraie pour tout
  membre de l'école et annule la branche « c'est mon enfant » qui suit.
  C'est ce qui exposait les élèves, les paiements et les absences de toutes
  les familles jusqu'à la v19. La bonne forme est
  `(current_role_value() = 'director' and school_id = current_school_id())`,
  celle qu'utilisaient déjà les policies d'écriture.

- Never use `supabase.from("x").select("x, y(z)")` embedded joins on
  load-bearing pages. It crashes hard when the FK name drifts.
- Never hardcode UI strings — go through the dictionary.
- Never throw in a server action if a `revalidatePath` follows. Return
  an error object.

- Un total (encaissé, en attente) ne se calcule jamais sur la liste PAGINÉE :
  il baissait dès qu'on facturait une classe (v68). Et `Realtime` regroupe les
  événements : un par ligne, donc un rechargement par élève facturé sinon.

- Une HEURE affichée depuis le serveur porte toujours
  `timeZone: "Africa/Algiers"` : Vercel tourne en UTC, une heure de retard
  sinon (v67).

## Features inventory (where each lives)

- **Enseignants** (v21) → le super-admin accorde les écoles
  (`teacher_schools`, `/adash/teachers`), le directeur les classes × matières
  (`teacher_assignments`, `/teachers`). Le périmètre vient de
  `getStaffScope()` (`lib/teaching.ts`) : toute action ouverte à un
  enseignant le revérifie côté serveur et écrit dans `activity_log`. Une page
  ou une action ne s'ouvre à lui que si on ajoute `"teacher"` explicitement.
  Un code enseignant ne doit jamais viser un compte existant.
- **Dashboard tiles** → `src/lib/features.ts` (iconKey, color, href)
- **Navigation** → `src/components/nav/nav-items.ts` : deux jeux par rôle,
  cinq entrées en bas sur téléphone, tous les modules dans la barre latérale
  à partir de `lg`. La coquille `(app)` bascule seule selon la largeur.
- **Identité des interlocuteurs** → `src/lib/partners.ts`. La RLS interdit à
  un élève / parent de lire le profil du directeur : lire un partenaire avec
  le client utilisateur renvoie null et produit un faux 404. Passer par
  `resolvePartners`, qui ne renvoie que nom / rôle / école.
- **Réponse autorisée** → `messages.allow_reply` (v17). Le directeur décide à
  l'envoi ; `sendMessageInThread` revérifie côté serveur.
- **Deux parents** → `student_parents` (v18) est la source de vérité ; lire
  les enfants d'un parent passe par `lib/children.ts` (`childIdsOf`), JAMAIS
  par `students.parent_id` qui ne porte que le premier. Les policies d'origine
  n'ont pas été réécrites : v18 en AJOUTE une par table (permissives = OU).
  Toute écriture doit renseigner `student_parents` ET laisser `parent_id`
  intact s'il est déjà posé. Réglage `features.secondParent`, off par défaut.
- **Fratrie** → `createStudent` accepte `sibling_of` : le `parent_id` de
  l'élève désigné est recopié sur le nouveau. Une famille = un compte parent,
  quel que soit le nombre d'enfants, chacun gardant son compte élève. Le
  formulaire enchaîne avec « Ajouter un frère ou une sœur de X ».
- **Compte famille** → `features.parentAccounts` (v17) : `true` = compte élève
  + compte parent distincts, `false` = un seul compte partagé.
- **Messaging** (chat-thread model) → `/messages` list (composeur direction :
  Élève = l'élève ET sa famille, Parent = ce parent seul (v62), Classe) +
  `/messages/[partnerId]` thread + `sendMessageInThread` action
- **Announcements** → `/announcements` + `createAnnouncement`. `class_id`
  NULL = toute l'école (défaut), sinon une classe : seuls ses élèves et leurs
  parents la lisent (RLS v22). `deleteAnnouncement` borné à l'école.
- **Student management** → `/students`, `/students/[id]`, with
  `StudentDangerZone` component for disable/delete
- **Notes et bulletins** → table `grades` (v20), helpers dans
  `src/lib/grades.ts` (moyenne PONDÉRÉE par coefficient, trimestre courant,
  appréciation). `/grades` : saisie par classe côté directeur, relevé côté
  élève/parent. Bulletin imprimable sur `/students/[id]/bulletin`.
  `GradeReport` sert l'écran ET le bulletin — ne jamais dupliquer le calcul
  de moyenne, deux totaux différents détruiraient la confiance.
  Une note non saisie reste vide : jamais convertie en zéro.
- **Appel de classe** → `recordAttendance` + `AttendanceRoll` sur `/absences`.
  L'action REMPLACE l'appel du jour pour la classe (suppression puis
  réinsertion), donc refaire l'appel corrige au lieu de dupliquer.
- **Cloche des notifications** (v57) → fil `lib/notifications.ts` (21 jours,
  sans « cours ajouté », sans échéances pour la direction, titres `notif.t.*`
  traduits) ; `NotificationBell` : le chiffre compte les non-lues arrivées
  depuis la dernière OUVERTURE du panneau, plus celles remises en non lu à
  la main (v61) ; lu/non lu par notification
  (toucher, bouton lu/non lu qui bascule, « Tout marquer comme lu »), et
  « Retirer de la liste » (v60) ; tout est rangé dans le `localStorage` par
  compte et par téléphone. Un champ nommé `subject` reçoit `autoComplete="off"` : sinon le
  navigateur propose des objets d'e-mails (« Convocation »).
- **Notifications sur le téléphone** (v55, Web Push) → envoi dans
  `lib/push.ts` (`pushToProfiles`, `familyAccounts`, `classFamilyAccounts`,
  `schoolAccounts`), JAMAIS bloquant ni levant d'erreur, plafonné à 4 s ;
  abonnements dans `push_subscriptions` (v26, écrite seulement par le
  serveur via `actions/push.ts`) ; réception et clic dans `public/sw.js` ;
  carte d'activation `components/push/PushOptIn.tsx` sur l'accueil (iPhone :
  seulement si l'app est sur l'écran d'accueil), montée par `HomePrompts`. Branché dans `director.ts` :
  devoir, absence (date = aujourd'hui à Alger), appel (NOUVEAUX absents
  seulement, pour qu'un appel refait ne renvoie rien), notes, messages,
  annonces. Textes `push.*` dans les trois langues, langue enregistrée avec
  chaque téléphone. Clés sur Vercel : `NEXT_PUBLIC_VAPID_PUBLIC_KEY`,
  `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (dans `.env.local` en local). Le
  service worker n'est installé qu'en production : en `next dev`, la carte
  ne peut pas s'abonner.
- **Ajouter à l'accueil** (v64) → `lib/install.ts` dit ce que l'appareil
  permet ; `components/install/` : `HomePrompts` (carte de l'accueil, UNE
  invitation à la fois : installer, puis notifications) et `InstallGuide`
  (étapes dessinées). Android/Chrome/Edge : vraie demande du navigateur,
  gardée par le script de `lib/install-script.ts` posé dans `app/layout`.
  iPhone : Apple interdit le bouton direct, d'où le guide (v65 : bandes
  d'écran réelles `public/install/`, iPhone en français sous Safari 26 ;
  dessins ailleurs). Les noms des
  boutons suivent la langue DU TÉLÉPHONE. Aussi dans le menu du profil.
- **Demandes de démo** (v47) → `/demo` (public, `DemoForm`) →
  `submitDemoRequest` (`actions/demo.ts`) → table `demo_requests` (v25) →
  console `/adash/demandes`. Email via Resend seulement si `RESEND_API_KEY`
  et `DEMO_NOTIFY_EMAIL` existent sur Vercel ; l'adresse de réception n'est
  JAMAIS écrite dans le code. Réseaux de Madrasati : `lib/site.ts`.
- **Site public et entrée de l'app** (v45, refait en v51) → `/` est le site
  public : textes `lib/i18n/site-copy.ts` (trois langues, type tiré du
  français), balisage serveur `components/site/Landing.tsx`, animations
  `components/site/SiteMotion.tsx` (GSAP + ScrollTrigger + SplitText +
  Lenis, tout est défait au démontage, intro une fois par session), style
  `app/site.css` ENTIÈREMENT préfixé `.mz` (il réutilise `.btn`, `.badge`…
  qui existent dans l'app). Ce CSS est importé par le composant CLIENT
  SiteMotion, pas par page.tsx : importé par la page serveur, il cassait le
  chargement des composants client (« reading 'call' »). Écrans d'exemple
  = école de démo (Lina Saïdi, 4e A, aucun impayé) ; photos dans
  `public/site/`. Les anciennes clés `site.*` du dictionnaire ne servent
  plus qu'à /demo. Depuis la
  v50 un compte connecté y a accès aussi : « Se connecter » devient « Mon
  espace » (→ `/dashboard`, qui renvoie le super-admin sur `/adash`).
  `/connect` et `/app` redirigent vers `/login` (`next.config.mjs`) : c'est
  l'adresse à donner aux familles. Le manifeste démarre sur `/login`.
  Sélecteur de langue commun : `components/i18n/LanguageSwitch.tsx`.
- **Guide de première visite** → `components/onboarding/OnboardingTour.tsx`,
  monté dans `(app)/layout` pour parents, élèves et direction (v66 :
  `DIRECTOR_STEPS`, qui vise les tuiles `tile:/href` et `alerts`). Cibles = attributs
  `data-tour` (`stats`, `today`, `modules`, `nav:/href`, `bell`, `profile`) ;
  une cible absente ou invisible saute l'étape. Auto si compte < 30 jours et
  pas encore vu sur ce téléphone (`localStorage`), relance par `startTour()`
  depuis le menu du compte. Tout nouvel onglet du bas pour ces rôles doit
  avoir son explication dans `NAV_BODY`.
- **Devoirs et examens d'une famille** (v58) → la RLS laisse lire devoirs,
  examens et emploi du temps à l'échelle de l'école (choix v19 : pas des
  données personnelles). Toute requête d'élève ou de parent DOIT donc se
  limiter à ses classes avec `familyClassIds()` (`lib/children.ts`) : page
  devoirs, accueil, fil de la cloche. Oublié, un élève de 4ème A voyait les
  devoirs de la 1ère et de la 2ème année.
- **Devoirs (élève / parent)** → `HomeworkList` : groupés par échéance (En
  retard, Pour aujourd'hui, Pour demain, Plus tard). La case « fait » est un
  pense-bête rangé dans le `localStorage`, PAS en base — ne pas la promouvoir
  en donnée scolaire sans décision de Nour.
- **Panneaux `fixed` et `backdrop-blur`** → depuis la v40 `AppHeader` n'a plus
  de flou, mais la règle tient pour tout conteneur filtré : un descendant
  `position: fixed` s'y positionne par rapport à LUI. Le menu
  profil s'affichait collé en haut : il passe par `createPortal` vers
  `document.body`. Même piège pour toute future feuille ou popover.
  COROLLAIRE : un panneau sorti par portail n'est plus un descendant du
  conteneur du bouton. Toute fermeture au clic extérieur doit tester LE
  PANNEAU AUSSI, sinon chaque clic à l'intérieur ferme le menu sur le
  `mousedown` et le `click` n'atteint jamais sa cible.
- **Emploi du temps** → vue **Jour** par défaut sur téléphone (pastilles des
  cinq jours, une ligne par cours, « En cours » sur fond Séyès), **Semaine**
  par défaut à partir de `lg`. La vue Semaine est une GRILLE : heures en colonne
  de gauche, une ligne par heure, cinq colonnes jour (dim→jeu). Le directeur
  la voit aussi, au-dessus de sa liste de gestion. L'amplitude horaire est
  déduite des créneaux existants, jamais d'un réglage — un réglage finirait
  par diverger des données. La « Pause » se détecte par chevauchement, pas
  par heure de début : un cours 10h30–11h30 occupe encore la ligne de 11 h.
  La case n'affiche que la matière et l'enseignant ; l'horaire n'apparaît
  que si le cours ne remplit pas exactement sa ligne (`fillsItsRow`), et la
  salle pas du tout — elle reste dans la liste de gestion du directeur.
UNE SEULE SEMAINE : `schedules` n'a PAS de date et les écoles confirment
  que la grille est la même toute l'année. Ne pas « corriger » cela en
  ajoutant un `week_start` aux schedules : une école ne ressaisit pas sa
  grille chaque lundi. Les flèches de navigation existent derrière
  `allowWeekNav` (faux par défaut) : elles ne changeraient que les dates et
  les examens, jamais les cours.
  Le directeur pose un cours en cliquant la case vide (`onPickSlot`).
- **Semaine scolaire** → `src/lib/week.ts` : `SCHOOL_WEEK` (dim→jeu),
  `schoolWeekStart()` et `weekKeyOf()`. Toute vue hebdomadaire passe par là.
  La cantine ancrait sa clé `week_start` sur le LUNDI : le menu du dimanche
  tombait dans la semaine précédente et restait invisible. Ne jamais dériver
  une clé de semaine avec `toISOString()` — en UTC+1 elle recule d'un jour.
- **Comptes parents** → `parent_codes` (migration v13), `generateParentCode`
  côté directeur (`ParentAccessCard` sur la fiche élève), inscription par
  code sur `/login` (onglet « J'ai un code », 3 étapes : code → formulaire →
  OTP), `AddChildCard` sur `/students` pour rattacher un 2e enfant.
  Un code par enfant ; même email ⇒ un seul compte, plusieurs enfants.
- **Facturation en masse** → `createPaymentsBulk` + `BulkPaymentSheet` sur
  `/payments` (école ou classe × N mensualités, sans doublon)
- **Reçus** → `payments.receipt_no` attribué par `next_receipt_no()` en base
  à l'encaissement ; NIF/RC de l'école dans `schools` (migration v14)
- **Compression images** → `src/lib/image.ts`, côté client avant upload
  (Canvas, WebP si possible). Photos ~300 Ko, avatars 512 px.
- **Pagination** → `/payments` et `/absences`, 100 lignes/page côté directeur,
  état porté par l'URL (`?page=`, `?status=`)
- **Password reset** → 3-step OTP flow in `/login` → "Mot de passe oublié"
- **Student signup via code** → 2-step OTP flow (form → OTP verify)
- **Modules par école** (v46) → `lib/modules.ts` : un module absent des
  `features` est ALLUMÉ. Préréglage Crèche / École dans la console
  (`FeatureToggles`). Une page de module appelle `requireModule()`
  (`lib/school.ts`) ; menus et tuiles filtrent via `disabledModules()`.
- **Logo et réseaux de l'école** (v46) → `schools.logo_url` (bucket `photos`)
  et `features.socials`, réglés dans la console (`SchoolBrandingForm`,
  `adminSetSchoolBranding`). Lus par `lib/school-branding.ts` (https seulement).
  Logo en haut à gauche (`SchoolMark`), réseaux au toucher
  (`SchoolIdentityButton`, portail) et en bas de l'accueil (`SchoolFollow`).
- **Erreurs de connexion** → `lib/i18n/auth-errors.ts` : tout message
  d'erreur de `/login` passe par `authErrorKey()`, jamais le texte brut.
- **Langues par école** (v43) → `schools.features.languages` (proposées) et
  `features.defaultLanguage`, lues par `lib/school-languages.ts`, réglées par
  le super-admin sur `/adash/schools/[id]` (`LanguageSettings`,
  `adminSetSchoolLanguages`). Absentes = les trois, français par défaut.
  `LocaleGuard` dans `(app)/layout` applique la langue par défaut à qui n'a
  pas CHOISI (cookie `madrasati_locale_chosen`) et chasse une langue retirée.
  `updateSchoolFeatures` FUSIONNE avec l'existant — ne jamais réécrire
  `features` en entier, les langues y vivent aussi.
- **PWA update** → `public/sw.js` nuclear-reset on version change,
  `PWARegister` auto-reload, `/force-update` escape hatch for stuck users
- **Console super-admin** → `/adash` (anciennement `/admin`), avec son PROPRE
  portail de connexion sur `/adash/login` : aucun lien depuis le site, layout
  `noindex`, middleware qui y renvoie les visiteurs non authentifiés. Layout
  desktop (barre latérale `lg:`), pages Vue d'ensemble / Écoles / Élèves /
  Comptes. Les actions multi-écoles vivent dans `src/app/actions/console.ts`
  (séparé de `admin.ts`), garde `requireSuperAdmin()` dans `src/lib/auth.ts`.
  L'URL discrète ne protège rien seule : la sécurité reste la garde de rôle
  serveur + RLS.
- **École de démonstration garnie** → `node scripts/seed-school.mjs
  --school="École Les Amandiers" --wipe` remplit une école EXISTANTE (classes,
  élèves, emploi du temps complet, devoirs, examens, échéances, absences,
  annonces, menus, rattrapages, photos, conversations) sans créer, modifier ni
  supprimer le moindre compte. L'école de test s'appelait « Mera School » :
  renommée « École Les Amandiers » (nom fictif) parce qu'une vraie Mera School
  existe. L'élève vedette (`--star`, défaut « Lina Saïdi », `--gender=m` pour un garçon, compte
  élève de tournage) est placé en 4ème année A, et tout ce qu'il voit se répond :
  absence d'hier ↔ message de la direction, composition passée ↔ seule note de
  composition, aucun impayé. Les dates partent du jour du lancement : relancer
  la veille d'un tournage. Les classes sont réutilisées (les
  `teacher_assignments` y sont accrochées). Les conversations se nouent
  avec les comptes déjà présents, jamais avec des comptes inventés.
  L'école porte `features.demo = true` (v56) : l'accueil directeur y masque
  l'alerte « familles sans compte parent », vraie par construction. M.
  Belkacem (enseignant) y a Mathématiques en 4ème année A.
- **École de démo pour un directeur** → `scripts/create-demo-school.mjs`
  (école, logo, directeur + 3 comptes fictifs, mots de passe écrits seulement
  dans `--out`, hors dépôt), puis `seed-school.mjs --cycles
  --star="Inès Benali" --wipe` : préscolaire → lycée, 50 élèves, grille sans
  professeur ni salle en double. Relancer le remplissage avant un rendez-vous
  remet les dates à jour, mais efface ce que le directeur a saisi.
- **Planning des examens** → `src/components/exams/ExamPlanner.tsx`, même
  grille que l'emploi du temps. La date de référence est passée en prop depuis
  le serveur (`todayIso`) : un composant client est aussi rendu côté serveur,
  et un `new Date()` au rendu casse l'hydratation.
- **Données de démo** → `node scripts/seed-demo.mjs [--reset]` crée une école
  complète (24 élèves, 3 classes, emploi du temps, impayés, absences, devoirs,
  menus, annonces) pour ne jamais présenter le produit sur des écrans vides.
  N'agit que sur l'école nommée « École El Amel — Démo ».

## Cache des fichiers `/_next/static`

`next.config.mjs` ne met l'en-tête « immutable, un an » qu'en PRODUCTION
(noms de fichiers hachés). En `next dev`, les noms ne changent pas
(`app/page.js`) : avec cet en-tête, le navigateur gardait une vieille page et
tout nouveau composant client plantait. Si ça arrive encore en local :
recharger sans cache.

## Performance

Les fonctions Next.js s'exécutaient par défaut à **Washington (iad1)** alors
que Supabase est en **Europe**. Chaque requête traversait donc l'Atlantique
deux fois — environ 90 ms aller-retour — et une page en enchaîne cinq à sept
vagues : middleware (`auth.getUser`), profil, école, notifications, données
de la page. Soit un demi-seconde de latence pure avant tout calcul.

`vercel.json` fixe la région sur **`cdg1` (Paris)** : le plan Hobby n'en
autorise qu'une, et Paris est à la fois près de Supabase et le point européen
le plus proche de l'Algérie.

Règle qui en découle : à chaque fois qu'on ajoute une requête dans une page,
se demander si elle peut partir en `Promise.all` avec les autres. Ce n'est
pas le nombre de requêtes qui coûte, c'est le nombre de VAGUES successives.
`fetchNotifications` en est le bon exemple : huit requêtes, deux vagues.

## Known operator tasks (things the user must do manually)

1. Apply every new migration in Supabase SQL Editor after a release that
   adds one.
2. Set `SUPABASE_SERVICE_ROLE_KEY` on Vercel (Production + Preview).
3. Configure the Magic Link email template with `{{ .Token }}`.
4. If OTPs expire too fast, raise "OTP Expiry" in Auth → URL Configuration.

## Previous machine notes

Project was developed from `C:\Users\PC PRO MAX\School` on Windows. On
the Mac, cloning the GitHub repo gives you **100% of the code** (all
migrations, components, actions, dictionaries).

The version badge in the header is the easiest way to confirm you're
on the latest build after any deploy: it should read `vX · <sha>` where
sha matches the latest commit on `main`.
