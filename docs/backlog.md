# Backlog — ce qu'on ne fait pas maintenant

Ce fichier existe pour que rien ne se perde sans encombrer le produit.
Rien ici n'est à implémenter sans que Nour le redemande explicitement.

---

## 1. Identité visuelle

**1.1 à 1.3 sont faits (v40)**, à la demande de Nour : charte « le cahier »
dessinée avec Claude Design — police IBM Plex Sans / Plex Sans Arabic, encre
#1E3A7B, marge rouge pour l'urgent, Séyès pour la sélection, rayons 6 / 8 px,
plus de dégradés ni d'ombres colorées. Logo de Nour dans `public/brand/`.
Les règles vivent dans `tailwind.config.ts`, `globals.css` et la section
« Identité visuelle » de CLAUDE.md.

### 1.4 Navigation desktop
La barre latérale en version web est, elle aussi, un réflexe par défaut.
À tester : une barre **horizontale en haut**, plus naturelle pour une app
scolaire consultée à la journée, et qui rend l'écran plus large pour les
tableaux (emploi du temps, notes, paiements — nos pages les plus denses).
Décision à prendre sur maquette, pas en refactorisant d'abord.

---

## 2. Fonctionnalités mises de côté

- **Exports CSV / PDF** : listes d'élèves, paiements, absences. Demandé tôt ou
  tard par toute école qui tient une comptabilité.
- **Rappels de paiement par WhatsApp** : canal réel en Algérie, bien plus que
  l'email. À creuser côté coût et côté API.
- **Compteur de messages du directeur** : affiche 0 alors que des
  conversations existent. Bug cosmétique connu, pas bloquant.
- **Navigation par semaine dans l'emploi du temps** : le code existe derrière
  `allowWeekNav` (faux par défaut) dans `ScheduleViewer`. Les écoles confirment
  que la grille est la même toute l'année. À ne ressortir que si une école
  demande des semaines différentes — éventuellement côté `/adash`.
- **Réveil automatique de Supabase** (projet free tier mis en pause après
  inactivité) : écarté. À ne remettre sur la table que si une pause arrive
  réellement avant un rendez-vous école.

---

## 3. À faire avec Nour (demandé le 21 déc. 2026, à ne pas oublier)

- **E-mails automatiques depuis l'adresse pro** (nom de domaine
  madrasatidz.com). Premier cas : une école est créée → son directeur reçoit
  un e-mail avec son accès et le lien vers la vidéo tuto. À régler d'abord :
  service d'envoi (Resend est déjà branché pour les demandes de démo),
  domaine vérifié (SPF, DKIM, DMARC), adresse d'expédition. À décider : un
  mot de passe temporaire dans l'e-mail (demande de Nour), ou le code à usage
  unique existant (`director_codes`), plus sûr car rien de réutilisable ne
  traîne dans une boîte mail. Autres envois possibles : code parent,
  bienvenue, mot de passe oublié.
- **Vidéo tuto** : troisième vidéo, posée, module par module, à partir des
  mêmes rushes. Son lien ira dans l'e-mail ci-dessus.

---

## 4. Règle de priorité

Tant qu'aucune école n'a signé : tout va au **fond**, pas à la **forme**.
Ce fichier est là pour que la forme ne soit pas oubliée le jour où elle
deviendra le sujet.
