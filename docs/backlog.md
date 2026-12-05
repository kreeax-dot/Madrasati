# Backlog — ce qu'on ne fait pas maintenant

Ce fichier existe pour que rien ne se perde sans encombrer le produit.
Rien ici n'est à implémenter sans que Nour le redemande explicitement.

---

## 1. Identité visuelle — APRÈS validation du produit

Le produit doit d'abord être validé par une vraie école. Refondre le design
avant, c'est repeindre une maison dont on ne sait pas encore si les murs
sont au bon endroit. Mais c'est un chantier **réel et important** : à l'échelle,
une interface qui ressemble à tous les projets générés par IA abîme la valeur
perçue du projet et fait reculer les gens.

### 1.1 Typographie et D.A. propre
Sortir des polices par défaut (system-ui / Inter) pour une police qui porte
l'identité Madrasati, utilisée **partout** : app, réseaux sociaux, plaquette,
démarchage. Une seule D.A. de bout en bout — c'est ce qui fait « vrai produit »
plutôt que « projet ».
Contraintes à ne pas oublier : la police doit tenir en **arabe** (RTL) autant
qu'en français, et rester lisible sur petit écran et sur les vieux Android.

### 1.2 Logo
À retravailler. **Nour s'en occupe lui-même** — ne pas en générer un.

### 1.3 Formes et arrondis
Les arrondis actuels (rounded-xl/2xl un peu partout, widgets, boutons, cartes)
sont exactement le vocabulaire de forme commun à tous les projets IA. Deux
directions à explorer, pas à cumuler :
- **Pousser plus loin** : arrondis plus francs + effet verre (translucidité,
  flou, profondeur) à la manière d'Apple / macOS / iOS.
- **Changer de langage** : assumer autre chose que l'arrondi — angles nets,
  trames, bordures, une géométrie qui n'appartienne qu'à nous.
Ce qui compte, c'est de **choisir** un vocabulaire de forme, pas d'hériter de
celui par défaut.
Garde-fou : tout effet verre coûte du GPU. `backdrop-filter` est déjà ce qui
nous a piégés sur `AppHeader` (voir CLAUDE.md, panneaux `fixed`). À évaluer
sur téléphone d'entrée de gamme avant de généraliser.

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

## 3. Règle de priorité

Tant qu'aucune école n'a signé : tout va au **fond**, pas à la **forme**.
Ce fichier est là pour que la forme ne soit pas oubliée le jour où elle
deviendra le sujet.
