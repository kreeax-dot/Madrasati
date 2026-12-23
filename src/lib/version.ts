// Bump APP_VERSION on every feature release. The version badge in the UI
// renders this string + the short git SHA from Vercel so a screenshot is
// enough to know which build is live.
//
//   v71 — Site public plus sobre, pour les directeurs : vraies captures de
//         l'application, textes courts, plus d'intro ni d'animations au
//         défilement (GSAP et Lenis retirés).
//   v70 — Site : le logo de l'en-tête ne se coupe plus en deux lignes.
//         L'adresse ne garde plus « ?_v=… » et la première visite ne
//         recharge plus la page.
//   v69 — Accueil : « Bonjour M. Belkacem » au lieu de « Bonjour M. ».
//   v68 — Code parent : le compte porte le nom du PARENT, plus celui de
//         l'enfant. Paiements : l'encaissé compte toute l'école. Une rafale
//         de changements ne déclenche plus qu'un seul rechargement.
//   v67 — Heure des messages (Alger), menu du jour de la bonne semaine,
//         nom de l'expéditeur dans la cloche des familles.
//   v66 — Guide de première visite pour la direction.
//   v65 — Guide iPhone corrigé sur un vrai iPhone, avec de vraies images.
//   v64 — « Ajouter à l'accueil » : un bouton sur Android, un guide en
//         images sur iPhone, et l'entrée dans le menu du profil.
//   v63 — Fil de discussion : le champ de saisie tient au-dessus de la barre
//         du bas sur iPhone (plus besoin de faire défiler).
//   v62 — Messages : la direction peut écrire à un PARENT précis (onglet
//         Parent, avec le nom de ses enfants), pas seulement à un élève.
//   v61 — Cloche : une notification remise en non lu compte de nouveau
//         dans le chiffre de la cloche.
//   v60 — Cloche : retirer une notification de la liste, la remettre en
//         non lu (le bouton lu/non lu bascule dans les deux sens).
//   v59 — Notification d'absence plus courte (« Absence de Lina
//         aujourd'hui », classe en seconde ligne) : l'ancienne était coupée
//         sur l'écran verrouillé.
//   v58 — Une famille ne voit plus que les devoirs et examens de SA classe
//         (accueil, liste des devoirs, cloche) ; case « fait » animée : la
//         carte reste barrée un instant puis glisse vers « Faits ».
//   v57 — CLOCHE : le chiffre se remet à zéro à l'ouverture, chaque
//         notification est lue/non lue (toucher ou ✓), plus de « cours
//         ajouté » ni d'échéances de la direction, 3 semaines max, titres
//         traduits. Plus de suggestions du navigateur sur « matière ».
//   v56 — École de démonstration (features.demo) : pas d'alerte « familles
//         sans compte parent », qui n'y a pas de sens.
//   v55 — NOTIFICATIONS SUR LE TÉLÉPHONE (Web Push) : absence (le jour même,
//         nouveaux absents seulement), annonce, message, devoir, note.
//         Carte d'activation sur l'accueil, texte dans la langue du
//         téléphone. Migration v26 + clés VAPID sur Vercel.
//   v54 — Le logo n'est plus coupé en bas dans les animations (le masque
//         d'apparition rognait la tranche du carré).
//   v53 — Intro du site : le logo n'apparaît plus en haut à gauche avant
//         d'être centré, et le point jaune arrive après les lettres.
//   v52 — NOUVEAU LOGO (coins adoucis + tranche, « m » et nom en Nunito,
//         point du « i » jaune) partout : site, application, icônes,
//         favicon ; animation de lancement de l'application (une fois par
//         session), la même que l'intro du site.
//   v51 — NOUVEAU SITE et nouvelle D.A : la page d'accueil est la maquette
//         « Madrasati 2 » (animations GSAP/Lenis, trois langues, écrans de
//         l'école de démo, vraies photos) ; l'application prend la même
//         D.A : papier chaud, boutons autocollant, titres en Nunito,
//         crayons des matières alignés sur le site.
//   v50 — Le site reste visible une fois connecté : madrasatidz.com ne
//         renvoie plus vers l'application ; « Se connecter » devient
//         « Mon espace » (icône profil) et mène à l'accueil du compte.
//         /connect (affiche parents, QR code) ouvre directement l'onglet
//         « J'ai un code » de /login.
//   v49 — ESSAI GRATUIT au lieu de « demander une démonstration » : bouton
//         « Essayer gratuitement », mention « Installation offerte, sans
//         engagement » sous le bouton, page /demo devenue « Essai gratuit »
//         (même formulaire, mêmes demandes dans la console).
//   v48 — Site : titres des trois groupes de fonctionnalités en vrais
//         titres séparés par un trait, phrase d'introduction explicite,
//         ligne « en trois langues » retirée ; contact légèrement au-dessus
//         des lignes du cahier, espace avant les boutons sur téléphone.
//   v47 — DEMANDE DE DÉMO : page /demo (formulaire + réseaux à côté),
//         enregistrée dans `demo_requests` (migration v25), visible dans la
//         console (/adash/demandes, statut nouvelle / contactée / traitée),
//         email de prévenance via Resend si RESEND_API_KEY et
//         DEMO_NOTIFY_EMAIL sont posés sur Vercel. Champ piège anti-robots,
//         une demande par contact toutes les dix minutes.
//         Site : fonctionnalités regroupées en trois thèmes, encadré « Tout
//         s'adapte à votre école », contact posé sur les lignes du cahier.
//   v46 — Erreurs de connexion traduites (« Invalid login credentials »
//         devient « Email ou mot de passe incorrect. »), jamais le message
//         brut. PHOTOS : la lecture laissait chaque famille voir toutes les
//         photos de l'école — migration v23 (directeur : tout ; photo de
//         classe : cette classe ; photo individuelle : cet élève et ses
//         parents) ; l'envoi vérifie que la classe / l'élève est de l'école.
//         MODULES PAR ÉCOLE + préréglage Crèche (sans devoirs, notes,
//         examens, rattrapages ; un compte par famille) : tuiles, menus et
//         pages suivent. LOGO ET RÉSEAUX de l'école, réglés dans la console :
//         logo en haut à gauche, réseaux au toucher et en bas de l'accueil.
//   v45 — SITE PUBLIC à la racine : promesse, modules, à qui ça sert,
//         comment on démarre, contact (Instagram / Facebook madrasati.dz),
//         en FR / AR / EN. L'aperçu du téléphone est fait des vrais
//         composants de l'app. `/connect` et `/app` mènent à la connexion ;
//         un compte connecté qui arrive sur `/` va sur son accueil. Le
//         sélecteur de langue est devenu un composant commun.
//   v44 — Fond de page gris très clair (#FAFAFA) au lieu du beige, et gris
//         chauds remplacés par des gris neutres (traits, textes). Le beige
//         reste dans le papier ligné de la connexion et dans le logo.
//   v43 — ANGLAIS, troisième langue (dictionnaire complet, `lib/i18n/en.ts`).
//         Langues PAR ÉCOLE, réglées par le super-admin sur la fiche de
//         l'école : lesquelles sont proposées (au moins une) et laquelle par
//         défaut. Rangées dans `schools.features` — pas de migration.
//         `LocaleGuard` applique la langue par défaut à qui n'a rien choisi
//         et retire une langue désactivée ; la connexion propose les trois
//         (l'école n'est pas encore connue). Dates et « il y a 5 min »
//         suivent la langue. Les réglages de modules fusionnent désormais
//         avec l'existant au lieu d'écraser l'objet.
//   v42 — Annonces ciblées : au-dessus du titre, « Destinataires » — toute
//         l'école (par défaut) ou une classe. Une annonce de classe n'est
//         lue que par ses élèves et leurs parents (policy réécrite, avec la
//         clause directeur qualifiée — la v12 laissait tout membre de
//         l'école tout lire). Le directeur peut supprimer une annonce de sa
//         liste, avec confirmation ; la suppression est bornée à son école.
//         Migration v22 à appliquer.
//   v41 — L'application s'ouvre directement sur la connexion : la page
//         d'accueil publique (accroche, « douleurs », liste de modules) est
//         retirée, « / » renvoie vers /login. Choix Français / العربية en
//         haut de la connexion, chaque option écrite dans sa langue.
//         GUIDE DE PREMIÈRE VISITE pour les parents et les élèves : l'écran
//         s'assombrit, un projecteur éclaire chaque élément (chiffres,
//         journée, modules, onglets, notifications, compte) avec une fiche
//         explicative. Automatique pour un compte de moins de 30 jours, une
//         seule fois par téléphone ; « Revoir le guide » dans le menu du
//         compte. Aucune donnée en base.
//   v40 — NOUVELLE IDENTITÉ VISUELLE, « le cahier ». Logo de Nour (carré
//         encre, marge rouge, « m »), police IBM Plex Sans + Plex Sans
//         Arabic, papier #FAF8F3, encre #1E3A7B, bleu #2747D9 pour les
//         boutons, marge #D2432F réservée à l'urgent, Séyès #DCE5F3 pour la
//         sélection. Rayons 6 / 8 px, plus de dégradés, de ronds décoratifs
//         ni d'ombres colorées. Les échelles Tailwind `slate`, `brand` et
//         `red` sont redéfinies : tout l'existant bascule d'un coup.
//         Accueil : date, « Bonjour », trois chiffres, la journée de l'élève
//         (« En cours »), tuiles blanches à icône encre — une icône par
//         module. Emploi du temps : vue Jour par défaut sur téléphone,
//         Semaine sur ordinateur. Devoirs : rangés par échéance, case à
//         cocher personnelle (gardée dans le navigateur, pas en base).
//         Couleur par matière (`lib/subject-color.ts`). Icônes PNG du store.
//         Aucun changement de données ni d'actions serveur.
//   v39 — compte enseignant : appel, notes, devoirs et examens limités à ses
//         classes et matières ; affectations par le directeur (/teachers),
//         écoles accordées depuis la console, journal d'activité.
//         Migration v21 à appliquer.
//   v38 — Trouver un élève pour saisir une absence. La liste déroulante
//         contenait tous les élèves de l'école ; passé cinquante noms elle
//         était impossible à parcourir sur téléphone, et le directeur
//         cherchait un élève en faisant défiler une école entière.
//         `StudentPicker` offre les DEUX chemins, parce qu'une école les
//         emprunte tous les deux : on tape le nom quand on le connaît, on
//         filtre par classe quand on ne le connaît pas. La recherche ignore
//         les accents — un directeur qui tape vite n'en met pas. Huit
//         propositions au maximum, puis on demande d'affiner : une liste
//         de deux cents noms n'est pas un résultat de recherche.
//         L'identifiant part dans un champ caché, donc `required` ne joue
//         pas : c'est le bouton d'envoi qui garde l'invariant.
//
//   v37 — Flèches de semaine retirées. Les écoles confirment que l'emploi
//         du temps est le même toute l'année : proposer de naviguer laissait
//         croire à une variation qui n'existe pas. La grille affiche la
//         semaine en cours, avec ses dates et ses examens. Le mécanisme
//         reste derrière `allowWeekNav`, faux par défaut — un booléen à
//         passer le jour où une école le demandera, pas une fonctionnalité
//         à réécrire.
//
//   v36 — NAVIGATION PAR SEMAINE dans l'emploi du temps, pour tous les
//         rôles. Un emploi du temps n'a pas de date : il se répète, et c'est
//         ce qu'une école veut — on ne ressaisit pas la grille chaque lundi.
//         Les flèches changent donc les DATES affichées et les EXAMENS, qui
//         sont ce qui varie réellement d'une semaine à l'autre. Une bande
//         « Examens » apparaît en haut de la grille quand la semaine en
//         compte, le jour du jour est entouré.
//         DIRECTEUR : une case vide porte un « + » ; cliquer dessus ouvre le
//         formulaire déjà rempli avec le jour et l'heure. Le formulaire étant
//         non contrôlé, il est remonté par une `key` pour que les valeurs par
//         défaut soient reprises.
//
//   v35 — Case d'emploi du temps allégée : plus d'horaire ni de salle par
//         défaut. L'heure est déjà dans la colonne de gauche, et la salle
//         ne bouge quasiment pas dans une école privée — deux lignes de
//         bruit dans une case de 70 px. L'horaire réapparaît quand le cours
//         NE REMPLIT PAS sa ligne (1 h 15, 1 h 30, départ à 9 h 15), sans
//         quoi on le lirait comme une heure pleine. La salle reste dans la
//         liste de gestion du directeur : l'information n'est pas perdue,
//         elle n'est plus répétée.
//
//   v34 — EMPLOI DU TEMPS EN GRILLE HORAIRE : les heures passent en colonne
//         de gauche, une ligne par heure, et chaque cours occupe la case de
//         son créneau. Auparavant une colonne par jour, cours empilés : on
//         voyait la journée mais pas l'heure, deux colonnes voisines
//         n'étant pas alignées. Le directeur voit la même grille au-dessus
//         de sa liste de gestion, donc un cours ajouté tombe sous ses yeux.
//         L'amplitude vient des DONNÉES (première heure de cours → dernière
//         heure de fin), pas d'un réglage : une école qui commence à 7 h 30
//         obtient sa grille sans rien configurer, et aucun réglage ne peut
//         diverger de l'emploi du temps réel.
//         La pause se détecte par CHEVAUCHEMENT et non par heure de début :
//         un cours de 10 h 30 à 11 h 30 occupe encore la ligne de 11 h, qui
//         ne doit donc pas s'afficher « Pause ».
//
//   v33 — Correctif du menu profil. En passant le panneau par un portail
//         (v32), il a cessé d'être un descendant du conteneur testé par la
//         fermeture au clic extérieur : chaque clic DANS le panneau était
//         donc vu comme un clic dehors, le menu se fermait sur le mousedown
//         et le click n'atteignait jamais le bouton. Ni la déconnexion ni le
//         changement de langue ne fonctionnaient. Le test exclut désormais
//         aussi le panneau.
//
//   v32 — NOTES ET BULLETINS (migration v20) : saisie d'une évaluation pour
//         toute une classe — matière, trimestre, nature, coefficient, puis
//         une note par élève. Une case vide n'est pas un zéro. Relevé par
//         matière avec moyennes pondérées côté élève et parent, et bulletin
//         trimestriel imprimable sur la fiche élève (même feuille A5 que le
//         reçu). Le même composant sert l'écran et le bulletin : deux
//         calculs de moyenne qui divergent ruineraient la confiance.
//         APPEL DE CLASSE : la liste de la classe, tout le monde présent par
//         défaut, un seul bouton. Enregistrer REMPLACE l'appel du jour, donc
//         se reprendre corrige au lieu d'empiler des doublons. La saisie
//         unitaire reste pour les cas isolés.
//         MENU PROFIL : le panneau s'affichait collé en haut sur mobile.
//         L'en-tête porte `backdrop-blur`, et un élément filtré devient le
//         bloc conteneur de ses descendants `fixed` — `bottom-0` visait donc
//         le bas de l'en-tête. Rendu par un portail dans `document.body`.
//
//   v31 — CANTINE : la semaine était ancrée sur le LUNDI alors que la semaine
//         scolaire algérienne commence le DIMANCHE. Le menu du dimanche
//         tombait donc dans la semaine précédente et n'apparaissait jamais, et
//         un directeur qui saisissait un dimanche publiait pour la semaine
//         d'avant. `schoolWeekStart` / `weekKeyOf` dans lib/week.ts, partagés
//         par la page et l'action. Au passage, la clé n'est plus calculée via
//         `toISOString()`, qui décalait la date d'un jour en UTC+1.
//
//   v30 — EXAMENS EN PLANNING : même grille dimanche→jeudi que l'emploi du
//         temps, mêmes couleurs par jour, avec navigation de semaine en
//         semaine puisqu'un examen tombe à une date et ne se répète pas.
//         Le directeur voit le planning d'abord, puis la liste qui permet de
//         supprimer. La date de référence vient du SERVEUR (`todayIso`) : un
//         composant client est aussi rendu côté serveur, et calculer
//         « aujourd'hui » des deux côtés casse l'hydratation.
//         « Horaires » devient « Emploi du temps » partout — plus scolaire.
//         La barre du bas autorise deux lignes, sans quoi le libellé serait
//         tronqué en « Emploi du… » dans une colonne de 75 px.
//         OUTIL : scripts/seed-school.mjs garnit une école EXISTANTE sans
//         toucher aux comptes, pour présenter le produit rempli.
//
//   v29 — DEUX PARENTS PAR ÉLÈVE (migration v18). Table de liaison
//         `student_parents` plutôt qu'un `parent_id_2` : le cas d'après
//         (tuteur, grand-parent) ne demandera pas une colonne de plus.
//         AUCUNE policy réécrite : les onze policies qui portent
//         `s.parent_id = auth.uid()` restent intactes, et une policy
//         PERMISSIVE est ajoutée par table pour le second parent —
//         PostgreSQL les combine en OU, donc le comportement actuel ne peut
//         pas régresser. `students.parent_id` reste le premier parent et
//         n'est jamais écrasé, sinon inscrire la mère couperait le père.
//         Côté app, `lib/children.ts` lit la table de liaison avec repli
//         sur `parent_id`. Réglage par école `features.secondParent`,
//         décoché par défaut.
//
//   v28 — FRATRIE : à l'inscription d'un élève, le directeur peut désigner
//         un frère ou une sœur déjà inscrit·e. Le `parent_id` est recopié,
//         donc si les parents ont déjà leur compte le nouvel enfant y
//         apparaît aussitôt — sans second code parent. Après création,
//         « Ajouter un frère ou une sœur de X » rouvre le formulaire en
//         gardant le lien : on inscrit rarement un seul enfant d'une
//         fratrie, et le directeur a la famille en face de lui.
//
//   v27 — SÉLECTEUR D'ENFANT sur l'emploi du temps pour un parent qui en a
//         plusieurs. Partout ailleurs les lignes portent le nom de l'enfant
//         et tout afficher ensemble se lit bien ; une grille horaire, non —
//         deux classes superposées donnent deux cours à 8 h. Choix porté par
//         l'URL (?child=), masqué quand il n'y a qu'un enfant.
//
//   v26 — MESSAGERIE : correction du 404 à l'ouverture d'un fil côté élève
//         et parent — la RLS leur interdit de lire le profil du directeur,
//         la page en concluait « introuvable » (lib/partners.ts lit le nom
//         et le rôle avec la clé de service, jamais l'email).
//         Le directeur choisit à l'envoi si le message appelle une réponse
//         (migration v17, messages.allow_reply) ; la règle est revérifiée
//         côté serveur, le masquage du champ n'étant qu'un confort.
//         Réglage par école : un compte élève + un compte parent, ou un seul
//         compte partagé par la famille (features.parentAccounts).
//         Barre du bas : la cantine cède sa place aux messages.
//
//   v25 — ACTIVATION PAR CODE, SANS OTP : créer un accès (directeur, élève
//         ou parent) émet un code à usage unique ; le compte naît à la
//         première connexion, quand la personne choisit son mot de passe.
//         Plus personne ne choisit le mot de passe d'un autre. L'OTP est
//         réservé au « mot de passe oublié ». Migration v16 (director_codes),
//         actions/redeem.ts, /login en deux étapes au lieu de trois.
//
//   v25 — GESTION DES ACCÈS DEPUIS LA CONSOLE : page Comptes, panneau par
//         ligne pour changer l'identifiant de connexion, régénérer un mot de
//         passe (tiré au sort côté serveur, affiché une seule fois) ou envoyer
//         un code à 6 chiffres. Page Élèves : colonne « Compte », et panneau
//         réunissant codes d'inscription (élève et parent) et reprise en main
//         des comptes existants — la même question côté opérateur, « pourquoi
//         cette famille n'arrive pas à entrer ». Les codes émis depuis la
//         console lisent l'école sur l'élève, jamais sur la session.
//         COQUILLE RESPONSIVE : une seule application, deux mises en page.
//         Jusqu'à lg, la colonne mobile et la barre du bas, inchangées. À
//         partir de lg, barre latérale fixe (SideNav) et contenu large.
//         Directeurs, parents et élèves se connectent au même endroit et
//         voient les mêmes pages avec les mêmes droits ; seule la mise en
//         page s'adapte à l'écran. La barre du bas plafonne à 5 entrées,
//         la latérale affiche tous les modules du rôle (nav-items.ts).
//
//   v24 — CONSOLE SUPER-ADMIN : /admin devient /adash, avec son propre
//         portail de connexion (/adash/login) qu'aucun lien n'expose et que
//         le layout marque noindex ; garde requireSuperAdmin() et middleware
//         qui y renvoie les visiteurs de la console. Layout desktop (barre
//         latérale lg:) et quatre pages : Vue d'ensemble, Écoles (compteurs
//         agrégés en 3 requêtes), Élèves toutes écoles (recherche, filtre,
//         CRUD) et Comptes (dernière connexion, comptes « sans profil »,
//         suppression groupée avec garde-fous). Actions multi-écoles isolées
//         dans actions/console.ts.
//         MIGRATION v15 : GRANT sur public pour anon / authenticated /
//         service_role — les projets Supabase récents ne les posent plus, et
//         sans eux chaque table répond 42501 comme si rien n'était migré.
//         OUTILS : scripts/check-supabase.mjs (vérifie les 26 objets des 14
//         migrations), scripts/seed-demo.mjs (école de démonstration
//         complète), scripts/create-super-admin.mjs.
//         BANDEAU : langue et déconnexion retirées de la barre du haut —
//         elles faisaient doublon avec le menu profil et tronquaient le nom
//         de l'école sur mobile.
//
//   v23 — FRONTEND : reçu de paiement imprimable (/payments/[id]/receipt)
//         avec NIF/RC de l'école, numéro de reçu, montant en toutes lettres
//         (lib/amount-words.ts) et emplacement de signature ; CSS @media
//         print qui masque la navigation et sort en A5. Dashboard directeur :
//         panneau « À traiter » (échéances en retard + montant, élèves à 3+
//         absences sur 30 jours, familles sans compte), masqué quand il n'y
//         a rien — une interface qui alerte en permanence n'est plus lue.
//         Dashboard parent : une carte « Aujourd'hui » par enfant (présence
//         du jour, menu de cantine, prochain devoir) — le carnet de liaison
//         numérique, ce qu'aucun concurrent algérien ne propose. Page
//         d'accueil réécrite : part des trois douleurs du directeur avant de
//         lister les modules, rangés par audience, et le mot « gratuit » est
//         retiré (il détruisait l'ancrage de prix avant la première
//         conversation).
//   v23 — FACTURATION EN MASSE + REÇUS : migration v14 (schools.nif / rc,
//         payments.receipt_no / method, fonction next_receipt_no, index
//         manquants sur payments et absences). `createPaymentsBulk` génère
//         un échéancier complet (école ou classe × N mensualités) sans
//         jamais dupliquer une échéance existante — 1800 saisies manuelles
//         remplacées par trois champs. `markPaymentPaid` attribue un numéro
//         de reçu calculé en base (anti double-clic), avec repli si la v14
//         n'est pas appliquée.
//   v23 — PAGINATION : /payments et /absences chargeaient TOUTE la table et
//         la poussaient au client. Maintenant 100 lignes par page côté
//         directeur, filtre de statut porté par l'URL (donc appliqué sur
//         toute la base, pas sur la page affichée). Les parents gardent
//         leur liste complète : elle tient sur un écran.
//   v23 — COMPRESSION DES IMAGES avant upload (lib/image.ts, Canvas, zéro
//         dépendance native). uploadToBucket stockait l'octet brut : une
//         photo de 3 Mo était téléversée, stockée ET retéléchargée à
//         3 Mo par chaque parent à chaque consultation. ~300 Ko désormais,
//         WebP si le navigateur sait l'encoder, avatars à 512 px. Divise
//         par ~10 le stockage et l'egress Supabase, et rend l'upload
//         supportable en 3G.
//   v23 — COMPTES PARENTS : le rôle `parent` était lu partout (pages, RLS
//         sur students/payments/absences/classes/schedules/homework/exams/
//         remedials/photos/announcements, résolution des destinataires de
//         messages) mais AUCUN parcours ne pouvait l'attribuer — seul
//         l'auto-enregistrement élève existait. Migration v13 : table
//         `parent_codes` (codes à usage unique par élève) + index sur
//         students.parent_id. Le directeur génère un code depuis la fiche
//         élève (ParentAccessCard) ; le parent le saisit sur l'écran de
//         connexion. L'onglet « Code élève » devient « J'ai un code » et
//         résout le code en 3 temps (code → formulaire → OTP) : élève ou
//         parent selon la table où il est trouvé, avec confirmation du nom
//         de l'enfant avant création du compte. L'enfant n'est rattaché
//         qu'APRÈS vérification de l'email, et la consommation du code est
//         atomique. Plusieurs enfants : un code par enfant, même email, un
//         seul compte — et une fois connecté le parent ajoute un enfant
//         directement depuis /students (AddChildCard), sans nouvel OTP.
//   v23 — i18n rendue réellement bilingue : `lang` + `dir` résolus côté
//         SERVEUR dans le root layout (avant, lang="fr" était en dur et le
//         RTL n'arrivait qu'après hydratation — un écran LTR puis un saut).
//         DEFAULT_LOCALE centralisé dans i18n/dictionary.ts : une seule
//         ligne pour basculer toute l'app en arabe le jour où l'école
//         pilote le demande (cf. décret 26-310 du 22/09/2026). Défaut
//         laissé sur "fr". 83 clés ajoutées FR+AR ; page de connexion
//         (qui n'avait AUCUN i18n), paiements, absences, examens,
//         rattrapages, fiche élève, cantine, photos, messages et les
//         éditeurs directeur passés par le dictionnaire — 224 chaînes en
//         dur ramenées à 112, dont 41 sur /admin (super-admin seul).
//         Semaine scolaire centralisée dans lib/week.ts : la cantine
//         tournait lundi→vendredi alors que l'emploi du temps est
//         dimanche→jeudi, donc le menu du dimanche était inatteignable et
//         un menu du vendredi publiable.
//         Contrat d'erreur structuré (lib/action-result.ts) sur les 20
//         server actions qui combinaient throw + revalidatePath, ce qui
//         produisait un digest Next.js illisible côté utilisateur.
//         Filtre school_id posé sur les 8 écritures admin qui ne
//         filtraient que par id (écriture inter-écoles possible).
//         Compteur de messages non lus scopé au destinataire.
//   v22 — password reset reverts to signInWithOtp (same flow as student
//         signup — uses Magic Link template the operator already
//         configured); announcements feature (migration v12 + page +
//         composer + notification feed); schedule week trimmed to
//         Sun-Thu with colored-column layout; dashboard tiles now show
//         large centered icons in sticker style
//   v21 — password reset uses the dedicated recovery flow
//         (resetPasswordForEmail + verifyOtp({type:'recovery'})) so OTPs
//         no longer expire in 60s; features.ts labels translated via
//         dictionary keys (dashboard tiles + bell rows); canteen days /
//         homework strings / HomeworkEditor wired to t(); new
//         migration v11 (students.is_active) + deleteStudent +
//         setStudentEnabled actions + StudentDangerZone UI
//   v20 — OTP UX hint on the OTP screen, ~40 new Arabic translations
//         (conversation thread, student form, signup screens), dashboard
//         hero now shows the school name above the greeting
//   v19 — NUCLEAR PWA cache reset: new SW deletes every previous cache on
//         activation, hard-reloads all controlled clients via postMessage,
//         passthrough fetch for HTML (no cache at all). PWARegister now
//         calls reg.update() with updateViaCache:"none", hard-reloads on
//         controllerchange with a cache-busting query param. /force-update
//         escape route unregisters every SW + clears every cache + clears
//         storage + drops IndexedDB + redirects to /login.
//   v18 — chat-style conversations (/messages list grouped by partner +
//         /messages/[partnerId] thread), notifications scoped + permanent
//         dismiss + clickable, version badge director-only, student email
//         on director detail, forgot-password OTP flow (3 steps)
//   v17 — fix PGRST205 on messages: migration v10 creates the table + RLS
//         + realtime; sendReply action lets student/parent reply to a
//         received message; MessagesInbox renders a Reply box on each
//         received message
//   v16 — full Arabic i18n with RTL (cookie-based locale, server-side `st()`
//         helper, ~150-key dictionary), email OTP signup (2-phase: send →
//         verify), sendMessage rewritten with structured-error contract +
//         search-by-name in the composer
//   v15 — fix root cause: PGRST205 on student_codes. Migration v9 (re)creates
//         the table + RLS; createStudent now rolls back the student row if
//         code generation fails unrecoverably → no orphan students
//   v14 — fix root cause: PGRST204 on students.avatar_url. Migration v8
//         adds the column; createStudent decoupled (phase 1 inserts the
//         row without avatar_url, phase 3 attaches the avatar as a
//         best-effort UPDATE that can never fail student creation)
//   v13 — DEBUG MODE: createStudent never throws, returns {ok,error,step,
//         details}; NewStudentForm surfaces the real Supabase error to the
//         director instead of the opaque "Server Components render" digest;
//         visible AR/FR toggle pinned in the header
//   v12 — admin client safety-net fallback, markAllNotificationsRead clears
//         DB, FR/AR i18n with RTL switch, file inputs accept gallery
//   v11 — student creation hard fix (admin client for ALL writes), notif
//         bell via React portal (escape parent containing-blocks), header
//         identity strip only on /dashboard, all emojis removed
//   v10 — design system applied to ALL pages (TopBar accent+icon), students
//         list uses admin client (no more empty for directors), notif panel
//         re-positioned with direct fixed + dvh fallback, login hero block
//   v9  — UI redesign: notif panel positioning fix, vibrant tile cards
//         with decorative blobs, hero greeting block, floating bottom nav
//   v8  — render-safe queries (FK-join crash fixed), bell stuck fix +
//         per-user lastSeen, /remedials director creator, app error boundary
//   v7  — delete school, director messaging, payments split, hard logout
//   v6  — school integrity repair (is_active default, orphan directors UI)
//   v5  — exams, rattrapages, photos, student avatars, class delete
//   v4  — app header, notifications, color identity, canteen
//   v3  — student codes, homework, search/filter
//
// Vercel sets VERCEL_GIT_COMMIT_SHA at build time for every deployment. We
// expose it as NEXT_PUBLIC_* via next.config (or fall back if running locally).
export const APP_VERSION = "v71";

export const APP_BUILD_SHA =
  process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local";

export const APP_BUILD_LABEL = `${APP_VERSION} · ${APP_BUILD_SHA}`;
