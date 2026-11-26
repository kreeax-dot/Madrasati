# Étude de marché — Madrasati

> Rédigée le 26 novembre 2026. Sources web citées en fin de document.
> **Avertissement sur les chiffres :** les statistiques officielles du secteur
> privé algérien sont contradictoires d'une source à l'autre. Chaque chiffre
> est donné avec sa source et son niveau de fiabilité. Ne jamais reprendre
> ces nombres dans un argumentaire commercial sans les avoir revérifiés.

---

## 1. Le paysage concurrentiel réel

Quatre acteurs comptent. Un cinquième n'en est pas un.

### 1.1 Ecolia — `ecolia-dz.com`

**Le concurrent le plus sérieux et le mieux positionné.**

| | |
|---|---|
| Positionnement | Recouvrement des frais + communication parents. **Rien d'autre.** |
| Prix | **5 000 DA/mois**, forfait. 60 000 DA/an payable d'avance. Illimité en élèves. |
| Langue | Interface d'administration **exclusivement en arabe, RTL natif** (choix assumé) |
| Hébergement | **Serveurs en Algérie**, invoque la loi n° 18-07 du 10 juin 2018 |
| Paiement | Chèque, virement, **espèces** — en dinars |
| Garanties | Satisfait ou remboursé 30 jours · pas de renouvellement tacite · prix verrouillé |
| Onboarding | Import Excel fait par eux · formation en une séance · support local 6j/7 |

Fonctionnalités fortes : facturation en masse (élève / classe / niveau / année),
facture PDF, encaissements cash + virement avec historique, **lettrage automatique
FIFO, paiements partiels et crédit**, tableau des soldes parents avec top débiteurs,
listes de relance exportables, portail parents, accusés de lecture, SMS en option,
rôles internes (Admin / Comptable / Secrétaire) avec **journalisation des
opérations sensibles**, export complet des données.

**Ce qu'ils n'ont pas, et qu'ils annoncent honnêtement dans leur FAQ :**

> « Ecolia gère-t-il les notes, les bulletins et les absences ? → **Non, pas
> aujourd'hui**, et nous préférons vous le dire maintenant plutôt que vous le
> laisser découvrir après la signature. »

C'est leur trou béant. Zéro pédagogie.

### 1.2 Sahliya — `sahliya.app`

**Le plus ambitieux sur le papier, le plus fragile en réalité.**

| | |
|---|---|
| Positionnement | « Pensez-y comme un **Pronote adapté aux réalités locales** » |
| Prix | 8 500 DA/mois (≤200 élèves) · 17 000 (≤600) · 34 000 (illimité + multi-sites). Annuel −17 % |
| Langue | FR + AR |
| Hébergement | **En Europe**, conformité RGPD |
| Paiement | **Virement SWIFT/IBAN, carte internationale, Wise** |
| Éditeur | Infra Salama SARL · contact@infrasalama.com · **WhatsApp +33** (France) |
| Essai | 30 jours gratuits sans carte |

Fonctionnalités annoncées : notes et bulletins PDF avec moyennes et coefficients,
logo de l'école sur le bulletin, alertes auto aux parents en cas de note
insuffisante, appel numérique « moins de 2 minutes », distinction
absence / retard / départ anticipé / justifiée, tableau des absences récurrentes,
messagerie archivée avec accusés de lecture, **génération automatique des emplois
du temps**, dashboards directeur avec alertes intelligentes, 2FA admin,
chiffrement AES-256, sauvegardes quotidiennes 30 jours, export complet.

**Les signaux de faiblesse, et ils sont lourds :**

- « Programme Lancement Algérie 2026 : **pour les 5 premières écoles privées
  algériennes** […] **Plus que 5 places** » → ils n'ont, selon toute vraisemblance,
  **aucun client payant**.
- Toute la FAQ est à la première personne du singulier : « **je** propose »,
  « **je** vous préviens », « **ma** priorité ». Fondateur solo.
- Numéro français, société française, encaissement en SWIFT / Wise. **Une école
  privée algérienne ne paie pas un abonnement en devises par Wise** — contrôle des
  changes, pas de carte internationale dans la plupart des établissements. C'est
  un défaut rédhibitoire d'adaptation au marché, pas un détail.
- Hébergement en Europe vendu comme un atout RGPD. Dans le contexte réglementaire
  algérien de fin 2026 (§2), c'est devenu un **handicap**.
- « Génération automatique des emplois du temps en tenant compte des
  disponibilités des enseignants, des salles et des contraintes pédagogiques » :
  c'est un problème d'optimisation combinatoire difficile. Promesse probablement
  en partie théorique.

### 1.3 CréaÉcole / Create DZ — `createdz.com`

**Un tout autre produit, sur un tout autre axe. À ne pas sous-estimer pour autant.**

C'est un **ERP administratif et financier**, pas un produit relation-famille :

- Fiche école avec **NIF et RC**, repris dans les documents officiels et les factures
- Employés : date d'intégration, salaire, fonction
- Factures employés (salaires) **et** étudiants (scolarité)
- Chaîne besoins de l'école → achats → dépenses, avec traçabilité complète
- **Pointage quotidien des étudiants et des employés**
- Tableau de bord filtrable par plage de dates (étudiants, revenus, dépenses, présence)
- Cible : écoles privées, **centres de formation**, établissements spécialisés

**Ce qu'ils n'ont pas du tout : aucun portail parents, aucune note, aucun bulletin,
aucune messagerie avec les familles, aucune absence côté parent.** Le produit
s'arrête à la porte du bureau de direction.

Modèle économique : Create DZ est une agence locale avec un catalogue large
(sites, branding, impression, réseaux, vidéosurveillance). Le formulaire de devis
propose des tranches de budget allant de « moins de 50 000 DA » à « plus de
500 000 DA » — donc **projet one-shot / licence, pas un SaaS récurrent**. Aucun
prix public pour CréaÉcole.

Leur vraie force : ils maîtrisent la réalité administrative algérienne (NIF, RC,
facture conforme, salaires). C'est une littératie que ni Ecolia ni Sahliya
n'affichent.

### 1.4 eStudying — **ce n'est pas un concurrent**

`estudying-dz.com` est une application de **téléchargement de cours pour étudiants
d'université** (« téléchargez vos cours rapidement », App Store + Google Play).
Aucun rapport avec la gestion d'établissement scolaire. À retirer de ta liste.

*(Au passage : leur certificat TLS ne couvre pas `www.estudying-dz.com`, qui renvoie
une erreur de sécurité. Détail, mais révélateur du niveau d'exécution.)*

### 1.5 Les autres, en bruit de fond

- **Dirassatic** (Dynamic Web Solutions) — se présente comme « la première web
  solution algérienne ». Un article de presse évoque **une dizaine d'écoles**
  utilisatrices. Plusieurs forfaits selon la taille, aucun prix public.
- **DZSchool** — logiciel 100 % algérien pour écoles primaires.
- **OpenEduCat** — open source, trilingue arabe / français / tamazight.
- **MyScol**, **Campus Pro**, divers ERP génériques.
- **Agences de dev sur mesure** : 6 à 12 millions DA HT pour un groupe de
  4 établissements / 3 800 élèves (chiffrage d'agence, à prendre avec prudence).

---

## 2. Le fait nouveau qui change tout : le décret 26-310

**Décret exécutif n° 26-310 du 22 septembre 2026** (JO n° 71), sur l'agrément, le
fonctionnement et le contrôle des établissements privés d'éducation :

| Disposition | Conséquence produit |
|---|---|
| Agrément du ministre sur avis de la **commission technique de wilaya** | Dossier administratif lourd à constituer |
| **Caution bancaire** garantissant la continuité de la scolarité | L'école doit prouver sa santé financière |
| **Programmes nationaux uniquement · arabe obligatoire** comme langue d'enseignement (sauf langues étrangères) · programmes étrangers interdits | **L'arabe n'est plus une préférence, c'est une obligation** |
| Aucune coopération avec un organisme étranger sans autorisation écrite du ministre | Un éditeur étranger devient suspect |
| **Inspections pédagogique, administrative ET financière** par les services habilités | L'école doit produire des états vérifiables |
| **Registre national des contrevenants**, sanctions jusqu'à la fermeture | La conformité devient existentielle |
| **Délai de 3 ans** pour la mise en conformité des établissements en activité | Une échéance = un déclencheur d'achat |
| **Exclus du décret : crèches et petite enfance, écoles coraniques, établissements étrangers** | La crèche reste un terrain léger |

### Quatre conséquences directes pour Madrasati

**a) Il faut basculer en arabe par défaut.** Aujourd'hui Madrasati est
français-d'abord avec un arabe partiel. Ecolia a fait le choix inverse — admin
100 % arabe RTL — et explique que l'adoption par les secrétariats est « nettement
plus rapide ». Le décret transforme ce choix en évidence. C'est la conséquence
produit la plus importante de toute cette étude.

**b) Les exports « prêts pour l'inspection » sont une fonctionnalité que personne
ne vend.** Registre d'appel, listes d'élèves par classe, états d'encaissement,
attestations de scolarité — imprimables, en arabe, présentables à un inspecteur.
Avec un délai de conformité de 3 ans, c'est le meilleur argument commercial
disponible sur ce marché, et il est libre.

**c) L'hébergement en Europe devient un passif.** Sahliya le vend comme un atout
RGPD ; Ecolia héberge en Algérie et cite la loi 18-07. Face à un inspecteur
financier et à un régulateur qui durcit, « vos données restent en Algérie » gagne.
**Madrasati, aujourd'hui sur Supabase + Vercel, est dans la même position faible
que Sahliya.** Il faut une réponse : région d'hébergement choisie, et à terme un
hébergement local — ou au minimum une politique d'export documentée.

**d) Les crèches sont hors décret.** Réglementation légère, pas d'agrément à
décrocher, vente plus rapide. Sahliya les ignore explicitement (primaire /
collège / lycée, 50 à 2 000+ élèves). Ecolia les accepte mais sous l'angle
encaissement. **C'est la tête de pont de Madrasati**, et le CLAUDE.md du projet
les visait déjà.

---

## 3. Taille du marché et parts de marché

### Les chiffres disponibles (tous à vérifier)

| Donnée | Source | Fiabilité |
|---|---|---|
| **628 établissements privés** dans 38 wilayas, agréments suspendus puis repris | Déclaration du ministre M. S. Saâdaoui | Ministérielle mais datée (~11 mois) |
| **Plus de 1 200 établissements privés, ~90 000 élèves** tous niveaux | La Tribune Algérie, citant des estimations ministérielles | Contradictoire avec la précédente |
| 586 écoles privées en 2021, ~5 % des établissements | Guide 2025 | Ancien |
| ~11 à 12 millions d'élèves au total (public + privé) | Ministère, rentrée 2026-2027 | Fiable |
| Frais de scolarité privés : ~18 000 DA/mois par élève | Presse (ancien) | À revérifier |
| Frais moyens 250 000 DA/an dans un groupe algérois | Chiffrage d'agence | Marketing |

Retiens l'ordre de grandeur, pas le chiffre : **entre 600 et 1 200 établissements
privés, quelques dizaines de milliers d'élèves**. Et une forte croissance du
secteur, que le décret vient à la fois encadrer et légitimer.

### Parts de marché : personne n'en a

C'est le constat le plus important de cette section.

- **Ecolia** n'affiche aucun logo client, aucun compteur, aucune étude de cas.
- **Sahliya** cherche ses 5 premières écoles.
- **Dirassatic** : une dizaine d'écoles citées dans la presse.
- **CréaÉcole** ne montre aucune réalisation scolaire (leurs références sont des
  sites web, des logos, un réseau de clinique).

**Le marché est vierge.** Avec 20 écoles, tu es probablement leader. Avec 5, tu
existes déjà plus que Sahliya. Cela change complètement le calcul : tu n'as pas à
rattraper qui que ce soit, tu as à exécuter avant eux.

---

## 4. Grille de prix du marché

| Modèle | Acteur | Montant |
|---|---|---|
| Forfait plat | **Ecolia** | 5 000 DA/mois · 60 000 DA/an · illimité |
| Palier par taille | **Sahliya** | 8 500 / 17 000 / 34 000 DA/mois |
| Par élève (pratique courante annoncée) | — | 100 à 150 DA/élève/mois |
| Par élève (chiffrage d'agence) | — | 1 500 à 4 000 DA/élève/an |
| Licence / projet one-shot | **CréaÉcole** et agences | 50 000 à 500 000+ DA |
| Sur mesure, groupe de 4 écoles | Agences | 6 à 12 M DA HT |

**Conclusion sur ton choix « à vie gratuit » : ne le fais pas.** Trois raisons :

1. Le stockage grossit chaque année (photos de classe, avatars) et la bande
   passante suit. Un engagement à vie t'expose à un coût croissant sans recette.
2. Tu détruis ton propre ancrage de prix. Une école qui a eu le produit gratuit à
   vie ne te servira jamais de référence tarifaire, et le dira aux autres.
3. Ecolia affiche publiquement 5 000 DA/mois. Si ton produit est gratuit, tu te
   positionnes implicitement en dessous de zéro, c'est-à-dire sans valeur.

**Fais plutôt : 1 an gratuit, avec le prix écrit sur la convention.**
« Valeur 48 000 DA/an, offerte la première année au titre du statut d'école
pilote. » L'école voit ce qu'elle reçoit, tu gardes ton ancrage, et le
renouvellement devient une conversation normale.

En échange, exige par écrit : droit de citer leur nom et leur logo, un témoignage
du directeur, et **une séance de retour par semaine** pendant le pilote.

### Grille recommandée après le pilote

| Segment | Prix | Raison |
|---|---|---|
| Crèche / maternelle, < 100 élèves | **3 500 DA/mois** | Segment hors décret, personne ne le sert |
| 100 à 300 élèves | **6 000 DA/mois** | Juste au-dessus d'Ecolia, avec la pédagogie en plus |
| 300+ élèves | **10 000 DA/mois** | Toujours 8 000 DA sous Sahliya Pro |

Annuel payable d'avance : 2 mois offerts (norme des deux concurrents).
**Et publie le prix.** Seul Ecolia le fait, et il s'en sert comme d'une arme dans
sa FAQ. Un prix caché, dans ce marché, dit « on va vous facturer à la tête ».

---

## 5. Écart fonctionnel : Madrasati face au marché

### Ce que le marché a et que Madrasati n'a pas

| Fonctionnalité | Ecolia | Sahliya | CréaÉcole | **Madrasati** |
|---|---|---|---|---|
| **Comptes parents** | ✅ portail | ✅ espace web | ❌ | ❌ **impossible à créer** |
| Notes, moyennes, bulletin PDF | ❌ assumé | ✅ | ❌ | ❌ |
| Facturation en masse / échéanciers | ✅ fort | — | ✅ | ❌ un par un |
| Reçu / facture PDF | ✅ | — | ✅ avec NIF/RC | ❌ |
| Impayés, top débiteurs, relances | ✅ fort | — | ✅ | ❌ |
| Appel de classe rapide | ❌ | ✅ < 2 min | ✅ pointage | ❌ un élève à la fois |
| Import Excel des élèves | ✅ fait par eux | ✅ | — | ❌ |
| Rôles internes (compta, secrétariat) | ✅ + audit | ✅ | ✅ | ❌ 4 rôles, pas d'enseignant |
| Export des données | ✅ politique explicite | ✅ | — | ❌ |
| Notifications WhatsApp | SMS en option | ✅ annoncé | ❌ | ❌ |
| Branding de l'école | — | ✅ logo + couleurs | — | ❌ |
| Remises fratrie, tarifs personnalisés | ✅ | — | — | ❌ |
| Comptabilité, salaires, dépenses | ❌ | ❌ | ✅ fort | ❌ |
| Multi-établissements | — | ✅ Premium | — | ⚠️ `school_id` déjà en place |

### Ce que Madrasati a et qu'eux n'ont pas

| | Détail |
|---|---|
| **Vraie PWA installable** | Service worker, mobile-first. Ecolia et Sahliya sont des portails web avec un habillage responsive — Sahliya écrit noir sur blanc « espace parents (interface web) ». Sur un marché où le parent n'a qu'un téléphone, c'est un écart réel. |
| **Cantine** | Aucun des trois ne l'a. Pour une crèche ou une maternelle, le menu de la semaine est consulté tous les jours. |
| **Photos de classe** | Aucun des trois ne l'a. C'est le levier émotionnel le plus fort auprès des parents de jeunes enfants, et la raison pour laquelle on ouvre l'app quotidiennement. |
| Devoirs par classe, rattrapages, annonces | Déjà construits |
| Arabe + RTL déjà câblé | Il reste à compléter le dictionnaire et à inverser le défaut |

---

## 6. Ce qu'il faut leur prendre, concrètement

### À Ecolia — la méthode commerciale

1. **La page qui part du problème, pas des fonctionnalités.** « Les directeurs
   d'écoles perdent des heures chaque semaine à suivre les impayés. » Puis trois
   douleurs nommées : retards de paiement, relances pénibles, suivi dispersé
   entre Excel / cahiers / WhatsApp. Madrasati doit nommer une douleur, pas
   lister dix modules.
2. **Le prix public.** Arme de différenciation immédiate.
3. **Le « non » honnête en FAQ.** Leur réponse sur les notes et bulletins est un
   chef-d'œuvre de construction de confiance. Fais pareil sur ce qui te manque.
4. **Le dispositif anti-risque** : remboursement 30 jours, pas de renouvellement
   tacite, prix verrouillé. Un directeur qui n'a jamais acheté de logiciel a peur
   de se faire enfermer — désamorce-le avant qu'il le dise.
5. **« Nous importons vos données pour vous. »** Le vrai frein n'est pas le prix,
   c'est l'effort de démarrage. Vends le démarrage, pas le logiciel.
6. **L'arabe comme levier d'adoption**, pas comme case à cocher.
7. **Rôles + journal des opérations sensibles.** Un directeur veut savoir qui a
   touché à la caisse.
8. **La politique de propriété des données**, écrite : export à tout moment,
   30 jours de récupération après résiliation.

### À Sahliya — le format de présentation

1. **La page fonctionnalités module par module** : une capture, un titre, un
   paragraphe, six puces. C'est le format que les directeurs lisent réellement.
2. **Les paliers par taille d'école**, même si tu commences en forfait plat.
3. **L'ancrage par référence** : « comme Pronote, mais pour ici ». Le directeur
   n'a pas à comprendre une catégorie nouvelle.
4. **Les alertes intelligentes** — note insuffisante, absences répétées. Tu as
   déjà les données ; c'est peu de code et ça se vend très bien.
5. **La FAQ rangée par thème** : Général / Tarifs / Technique / Sécurité / Support.
6. **Le parcours de démo** : 20 minutes, environnement de test avec leurs vraies
   classes, accompagnement à la prise en main.

### À CréaÉcole — la conformité algérienne

1. **NIF et RC sur les factures et documents officiels.** Une facture conforme
   n'est pas une option en Algérie. Ni Ecolia ni Sahliya ne le mettent en avant.
   C'est un détail qui fait « ils connaissent le pays ».
2. **Un module caisse léger** : encaissements contre dépenses, salaires
   enseignants. Les directeurs de petites écoles tiennent leur gestion dans
   Excel. Ecolia a sauté cette partie ; c'est une brèche.
3. **Le pointage des employés.** Beaucoup de petites écoles paient à la présence.

### À l'international — les adaptations qui marcheraient ici

**France — le carnet de liaison numérique.** C'est la fonctionnalité reine du
primaire français. Pronote Primaire (lancé par Docaposte après essai dans
60 écoles) vend un carnet de liaison, un cahier de vie, un blog de classe, une
messagerie interne. Klassroom réunit carnet de liaison + cahier de vie + cahier
de texte dans une app téléphone, autour de 2 à 3 € par élève. Beneylu School
revendique ~10 000 écoles et ~1 million d'utilisateurs.

→ **C'est la meilleure adaptation disponible pour Madrasati.** Le cahier de vie
— la photo et le mot quotidien de la maîtresse au parent — se superpose exactement
sur ton module photos existant. Pour une crèche ou une maternelle algérienne,
c'est le produit. Et c'est à des années-lumière de ce qu'Ecolia ou Sahliya
proposent.

**Golfe — WhatsApp comme canal de recouvrement.** Les éditeurs saoudiens et
émiratis envoient les rappels d'échéance par WhatsApp avec un lien de paiement
personnalisé, avant et après la date. Les gains de recouvrement annoncés (30 %,
60 % de temps gagné) sont des chiffres de vendeurs, à ne pas reprendre tels
quels — mais le canal, lui, est le bon. **En Algérie WhatsApp est le canal par
défaut de toute la relation école-parents aujourd'hui** (les groupes informels
que tes concurrents promettent de remplacer). Une relance WhatsApp bat le SMS sur
le coût et sur le taux d'ouverture.
*Contrainte à vérifier : l'envoi de modèles officiels passe par WhatsApp Business
API, ce qui demande une validation.*

**Golfe — les rails de paiement locaux.** Les éditeurs de la région intègrent les
passerelles nationales (Mada, Sadad, N-Genius). L'équivalent algérien, c'est
**CIB et Edahabia** (SATIM). Personne ne le fait sur ce marché : Ecolia saisit les
encaissements cash et virement à la main, Sahliya encaisse son propre abonnement
en SWIFT. **Être le premier à encaisser des frais de scolarité par CIB/Edahabia
dans l'app serait un avantage difficile à rattraper** — et ça règle au passage le
problème de trésorerie que toute la communication d'Ecolia met en avant.

---

## 7. Positionnement recommandé

**Ne pas attaquer Ecolia sur le recouvrement.** C'est tout leur produit, ils ont
un an d'avance dessus, et leur lettrage FIFO avec paiements partiels n'est pas
trivial à rattraper.

**Ne pas attaquer Sahliya sur le bulletin de lycée.** C'est un produit de forme
Pronote, lourd, et le décret qui uniformise les programmes nationaux va plutôt
aider celui qui standardise les bulletins.

**La position défendable :**

> **L'application des familles, pour les crèches et petites écoles algériennes.
> En arabe, sur le téléphone, conforme au décret.**

Trois piliers :

1. **Le lien quotidien école-famille.** Photos, cantine, annonces, devoirs,
   absence du jour. Le carnet de liaison numérique. Personne ne le fait en
   Algérie. C'est ce qui fait ouvrir l'app tous les jours, et c'est ce que le
   directeur montre aux parents à l'inscription pour justifier ses frais —
   exactement l'argument « école moderne et connectée » qu'Ecolia utilise déjà
   mais avec un simple portail de factures derrière.
2. **La conformité 26-310.** Arabe par défaut, exports prêts pour l'inspection,
   données exportables. Un délai de 3 ans, c'est un calendrier de vente.
3. **Le téléphone d'abord.** Vraie PWA installable, qui tient sur de la 3G.

**Le segment de tête de pont : crèches, maternelles et primaires de 40 à
250 élèves.** Hors décret pour les crèches, ignoré par Sahliya, mal servi par
Ecolia, et trop petit pour les agences de sur-mesure.

---

## 8. Plan d'action

### Cette semaine — avant de démarcher
1. **Comptes parents** — confirmé comme le trou n°1 *et* le cœur du positionnement
2. **Paiements en masse + reçu PDF avec NIF/RC** — la force d'Ecolia + la rigueur de CréaÉcole
3. **Pagination** des pages-listes
4. **Bascule arabe par défaut** + dictionnaire complété — c'est réglementaire

### Les 2 semaines avec l'école pilote
5. **Appel de classe en un écran** + notification immédiate au parent
6. **Notes + bulletin PDF bilingue** avec logo de l'école
7. **Import Excel des élèves**
8. **Exports inspection** : registre d'appel, états d'encaissement, listes par classe

### Ensuite
9. Relances WhatsApp
10. Paiement CIB / Edahabia
11. Rôles enseignant / secrétaire / comptable + journal d'audit
12. Landing page : prix public, FAQ par thème, formulaire de démo
13. Réponse sur l'hébergement (région Supabase, loi 18-07), monitoring d'erreurs, sauvegardes

---

## Sources

- [Ecolia — tarifs et FAQ](https://ecolia-dz.com/fr#pricing)
- [Sahliya — fonctionnalités](https://www.sahliya.app/fonctionnalites.html) · [tarifs](https://www.sahliya.app/tarifs.html) · [FAQ](https://www.sahliya.app/faq.html)
- [CréaÉcole — Create DZ](https://www.createdz.com/fr/logiciels/creaecole/)
- [EStudying](https://estudying-dz.com/) · [sur l'App Store](https://apps.apple.com/app/id6742380067)
- [Algerie-eco — Écoles privées : les nouvelles règles fixées](https://algerie-eco.com/2026/10/15/ecoles-privees-en-algerie-les-nouvelles-regles-fixees/)
- [TSA — L'Algérie durcit la réglementation, arabe obligatoire](https://www.tsa-algerie.com/ecoles-privees-lalgerie-bannit-les-programmes-etrangers-larabe-obligatoire/)
- [Algerie360 — arabe obligatoire, décret 26-310](https://www.algerie360.com/ecoles-privees-langue-arabe-obligatoire-decret/)
- [Middle East Eye — Algeria bans foreign curricula](https://www.middleeasteye.net/news/algeria-bans-foreign-curricula-private-schools-and-makes-arabic-mandatory)
- [Le Courrier d'Algérie — nouvelles règles d'agrément](http://lecourrier-dalgerie.com/ecoles-privees-de-nouvelles-regles-encadrent-lagrement-et-le-fonctionnement/)
- [CAPDZ — vers de nouvelles procédures d'agrément](https://capdz.dz/2026/02/25/ecoles-privees-vers-de-nouvelles-procedures-dagrement/)
- [La Tribune Algérie — 2026, l'année du grand tournant](https://www.latribune-algerie.com/algerie/ecoles-privees-en-algerie-2026-lannee-du-grand-tournant/)
- [L'Algérie Aujourd'hui — reprise des agréments (628 établissements)](https://lalgerieaujourdhui.dz/education-nationale-reprise-prochaine-de-loctroi-des-agrements-aux-ecoles-privees/)
- [Just-Info DZ — rentrée 2026-2027, 11 millions d'élèves](https://just-infodz.com/rentree-scolaire-2026-algerie-mesures-ministere/)
- [Maghreb Émergent — Dirassatic](https://maghrebemergent.news/fr/dirassatic-la-premiere-web-solution-algerienne-de-gestion-des-ecoles-en-ligne/) · [DZSchool](https://maghrebemergent.news/fr/dzschool-un-logiciel-100-algerien-de-gestion-des-ecoles-primaires/)
- [OpenEduCat — school management system in Algeria](https://openeducat.org/fr/solutions/school-management-system-in-algeria/)
- [Kolonell — prix logiciel gestion écoles privées Alger 2026](https://kolonell.com/fr/blog/logiciel-gestion-ecoles-privees-alger-prix-dzd-2026)
- [Index Education — plaquette Pronote Primaire 2025](https://www.index-education.com/contenu/telechargement/pnprim/v2025.0/pdf/plaquette-commerciale-pronote-primaire-2025.pdf)
- [Klassroom — fiche académie de Normandie](https://prim76.ac-normandie.fr/IMG/pdf/klassroom-2.pdf)
- [Beneylu School — présentation](https://informations-pratiques.org/articles/mon-compte-beneylu-school.html)
- [Ubisky — WhatsApp fee reminders, écoles du Golfe](https://ubisky.org/blog/uae-schools-automated-fee-collection-whatsapp-parent-updates)
- [Schoolites — school ERP UAE](https://schoolites.com/school-erp-uae)
