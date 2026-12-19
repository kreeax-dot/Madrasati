# Charte graphique Madrasati — v51 (décembre 2026)

La référence visuelle unique pour le site, l'application, les reels et les
visuels. Source de vérité dans le code : `src/app/site.css` (site),
`tailwind.config.ts` + `src/app/globals.css` (application).

Inspiration : le style « autocollant » de Duolingo, mais avec NOS couleurs
(encre, bleu, marge). Esprit : le cahier d'écolier, joyeux et clair, jamais
« corporate ».

---

## 0. Le logo (v51)

Le symbole : un **carré encre aux coins adoucis** (rayon 20 % du côté), le
**trait rouge** de la marge à 21,4 % du bord gauche (5,5 % de large), un
**« m » crème en Nunito 900**, et une **tranche** dessous (7 % du côté, encre
foncé `#14295A`) comme les boutons autocollant.

Le nom : **« madrasati » en Nunito 900, encre**, dont le **point du « i » est
un petit carré jaune `#F2B200`** légèrement penché (8°) ; « مدرستي » dessous en
IBM Plex Sans Arabic 700, aligné à gauche.

Règles :
- Le jaune ne sert QU'AU point du « i ». Le rouge reste le trait de marge.
- Pas de trait de crayon sous le nom dans le logo : c'est un effet
  d'animation (il peut se dessiner puis disparaître dans une vidéo).
- **Version à plat** (sans tranche) pour l'impression, les tampons, les
  documents officiels : fichiers `*-a-plat.png`.
- Sur fond encre : carré crème, « m » encre, nom crème (fichiers `*-sombre`,
  `symbole-creme.png`).
- Taille minimale du symbole : 24 px. Pas d'ombre floue, pas de dégradé,
  pas de déformation.
- Icône d'application : carré encre plein (le téléphone arrondit lui-même),
  trait rouge et « m » crème, sans le nom.

## 1. Couleurs

| Nom | Hex | Rôle |
|---|---|---|
| Encre | `#1E3A7B` | Titres, logo, fonds sombres, élément actif |
| Bleu | `#2747D9` | Boutons, liens, le mot mis en valeur |
| Bleu foncé | `#1A2E9C` | Tranche sous les boutons bleus |
| Marge (rouge) | `#D2432F` | Le trait du logo ; ailleurs **uniquement l'urgent** (impayé, retard, examen) |
| Marge fond | `#FBE9E5` | Fond d'un élément urgent |
| Séyès | `#DCE5F3` | Lignes du cahier, sélection, « en cours » |
| Papier | `#FAF8F3` | Fond de page (jamais de blanc pur en fond) |
| Crème | `#F5F1E8` | Texte sur fond encre, lettre du logo |
| Blanc | `#FFFFFF` | Cartes posées sur le papier |
| Trait | `#E6E1D6` | Bordures, filets, tranche des cartes |
| Trait foncé | `#D3CCBC` | Bordure au survol |
| Texte | `#1C1C1A` | Texte courant |
| Texte 2 | `#6B6860` | Texte secondaire |

### Les crayons (une couleur par matière / module)

| Crayon | Hex | Matières / modules |
|---|---|---|
| Jaune | `#F2B200` | Mathématiques, devoirs |
| Vert | `#2E9E5B` | Arabe, absences, paiements |
| Violet | `#7B4FD6` | Français, notes |
| Cyan | `#1597C4` | Informatique, emploi du temps, messages |
| Rose | `#E05297` | Anglais, examens, photos |
| Orange | `#EE8A1F` | Sciences, cantine |

Règles : un crayon s'utilise en **petit** (liseré de 4 px, carré d'icône
teinté à 13 %, point de couleur), jamais en grand fond. Le rouge n'est
jamais un crayon.

## 2. Typographie

| Usage | Police | Graisse | Taille | Détail |
|---|---|---|---|---|
| Grands titres (display) | **Nunito** | 900 | 48–96 px (site), 28 px (app) | interlignage 1.02, approche −0.025 em, encre |
| Mot mis en valeur | Nunito | 900 **italique** | idem | bleu `#2747D9`, souligné d'un trait de crayon tracé à la main |
| Titres de section (app) | Nunito | 800 | 18 px | encre |
| Texte courant | IBM Plex Sans | 400 | 17 px (site), 14–15 px (app) | interlignage 1.55, texte ou texte 2 |
| Étiquettes, boutons | IBM Plex Sans | 700 | 13–15 px | **CAPITALES**, espacement +0.053 em |
| Petites étiquettes (eyebrow) | IBM Plex Sans | 600 | 12–13 px | CAPITALES, +0.09 em, texte 2 |
| Codes, heures | IBM Plex Mono | 500 | — | |
| Arabe | IBM Plex Sans Arabic | 500–700 | — | pas d'italique en arabe, pas d'espacement de lettres |

Nunito n'a pas de lettres arabes : en arabe, les titres sont en IBM Plex Sans
Arabic 700.

## 3. Formes et style « autocollant »

- **Bouton principal** : fond bleu, texte blanc, rayon **12 px**, hauteur
  54 px (44 px petit), une tranche de **4 px** dessous en bleu foncé
  (`box-shadow: 0 4px 0 #1A2E9C`). À l'appui : la tranche disparaît, le
  bouton descend de 4 px.
- **Bouton secondaire** : fond blanc, texte bleu, bordure **2 px** trait,
  même tranche en couleur trait.
- **Carte** : blanche, bordure **2 px** `#E6E1D6`, rayon **8 px**, tranche de
  3 px dessous (`0 3px 0 #E6E1D6`). Jamais d'ombre floue colorée.
- **Autocollant flottant** (notification, « Nouvelle note ») : carte blanche
  2 px + tranche 3 px, icône dans un carré de 36–44 px teinté du crayon,
  titre en gras 14 px, sous-titre 12,5 px texte 2. Légèrement penché
  (±2°).
- **Liseré** : barre verticale de 4 px de la couleur de la matière à gauche
  d'une ligne (cours, devoir).
- **Étiquettes** : rectangles à 6 px, capitales 700, jamais de pilule.

## 4. Textures et fond

- **Papier Séyès** : fond papier + lignes horizontales tous les 32 px
  (`rgba(220,229,243,.85)`), sous-lignes tous les 8 px (`.38`), colonnes tous
  les 32 px (`.55`). Pour les fonds de section, discret.
- **Marge rouge** : un trait vertical rouge de 2 px à gauche, pour une
  ouverture ou une fermeture.
- **Fond sombre** : encre, lignes séyès à 7 % d'opacité, texte crème.

## 5. Mise en page et mouvement

- Largeur maximale 1200 px, marges latérales 20–40 px, beaucoup de vide.
- Une idée par section : petite étiquette en capitales → grand titre Nunito
  avec un mot en italique bleu → une phrase en texte 2 → un visuel.
- Visuel phare : un **téléphone** qui montre un écran réel de l'app, entouré
  d'autocollants flottants.
- Mouvement : les lignes de titre montent depuis un masque (expo.out
  ~1,2 s), les autocollants apparaissent en rebond (back.out), le trait de
  crayon se dessine sous le mot. Rien ne clignote, pas de dégradé, pas de
  flou.

## 6. Interdits

Dégradés, flou, ombres colorées, rayons de 24 px et plus, ronds décoratifs,
rouge en dehors de l'urgent, crayon en grand fond, blanc pur en fond de page,
Nunito pour le texte courant, capitales dans le texte courant.

## 7. Fichiers

- Logos, icônes, bannières, polices : ce dossier même (`logo/`, `icones/`,
  `bannieres/`, `polices/`). Sources HTML des rendus dans
  `docs/logo-v51/` du projet Madrasati.
- Écrans d'exemple : le site en ligne, madrasatidz.com (sections « Fonctionnalités »
  et « Pour qui »), en attendant les vraies captures.
- Démo cohérente : élève **Lina Saïdi**, 4e A, école « École Les Amandiers »,
  aucun impayé.

---

Le message à envoyer à Editing OS est dans `MESSAGE-EDITING-OS.md`.
