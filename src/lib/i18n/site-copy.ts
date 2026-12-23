import type { Locale } from "./locales";

/**
 * Les textes du site public (v71), dans les trois langues.
 *
 * Le lecteur est un directeur ou une directrice : on dit en une phrase ce
 * qu'est Madrasati, on montre trois preuves (de vraies captures), on dit à
 * qui ça sert et comment on commence. Rien d'autre.
 *
 * Rangés à part du dictionnaire de l'application : ils ne servent qu'à la
 * page d'accueil. Le type vient du français : une langue à qui il manque un
 * texte ne compile pas.
 *
 * Règle de fond : rien qu'on ne puisse montrer dans l'application. Les
 * captures viennent de l'école de démonstration (fictive).
 */

/** Un titre dont un mot est mis en valeur : [avant, mot, après]. */
type Em = readonly [string, string, string];
type Pair = readonly [string, string];

const fr = {
  metaTitle: "Madrasati — l'application de gestion des écoles privées et des crèches",
  metaDescription:
    "Madrasati aide les écoles privées et les crèches d'Algérie à gérer absences, notes, paiements et emploi du temps, et à informer les familles.",
  nav: {
    home: "Madrasati, retour en haut",
    main: "Navigation principale",
    features: "Fonctionnalités",
    who: "Pour qui",
    how: "Comment ça marche",
    signin: "Se connecter",
    mySpace: "Mon espace",
    trial: "Essai gratuit",
    trialLong: "Demander un essai gratuit",
    open: "Ouvrir le menu",
    close: "Fermer le menu",
    language: "Langue",
  },
  hero: {
    title: ["Gérez votre école, informez ", "les familles", "."] as Em,
    lead: "Madrasati est l'application des écoles privées et des crèches : absences, notes, paiements, emploi du temps et messages, au même endroit.",
    more: "Voir les fonctionnalités",
    note: "Installation offerte, sans engagement",
    dashboardAlt:
      "Le tableau de bord de la direction : nombre d'élèves, impayés, points à traiter et accès aux modules",
    parentAlt: "L'accueil d'un parent sur téléphone : la journée de son enfant",
  },
  features: {
    title: "Le travail de tous les jours, simplifié",
    rows: [
      {
        title: "Un élève absent, sa famille est prévenue",
        body: "L'enseignant fait l'appel en quelques secondes. Les parents reçoivent une notification sur leur téléphone.",
        alt: "L'appel d'une classe : tous les élèves présents, une élève notée absente",
      },
      {
        title: "Les bulletins se préparent tout seuls",
        body: "Les enseignants saisissent les notes, les moyennes se calculent avec vos coefficients. Le bulletin est prêt à imprimer.",
        alt: "Le bulletin du premier trimestre d'une élève, avec ses moyennes et ses coefficients",
      },
      {
        title: "Vous savez qui a payé",
        body: "Facturez une classe entière en une fois, suivez les impayés et remettez un reçu numéroté au nom de votre école.",
        alt: "Un reçu de paiement numéroté, au nom de l'école",
      },
    ],
    push: ["Absence de Lina aujourd'hui", "4ème année A"] as Pair,
    modulesTitle: "Tous les modules",
    modulesLead: "Crèche ou école, vous activez seulement ceux dont vous avez besoin.",
  },
  roles: {
    title: "Un accès pour chacun",
    items: [
      ["Direction", "Toute l'école sur un seul écran : élèves, paiements, absences, annonces."],
      ["Enseignants", "L'appel, les notes et les devoirs de leurs classes, et rien d'autre."],
      ["Parents", "La journée de leur enfant, ses résultats et ses échéances."],
      ["Élèves", "Leurs cours, leurs devoirs et leurs notes."],
    ] as Pair[],
  },
  steps: {
    title: "Prêt en trois étapes",
    items: [
      ["Nous installons avec vous", "Vos classes, vos matières et votre emploi du temps sont configurés avec notre équipe."],
      ["Vous remettez les codes", "Chaque famille et chaque enseignant reçoit un code personnel pour ouvrir son compte."],
      ["Tout le monde suit", "Sur téléphone ou ordinateur, en français, en arabe ou en anglais."],
    ] as Pair[],
  },
  closing: {
    title: "Essayez Madrasati dans votre école",
    lead: "Laissez-nous vos coordonnées, nous installons l'application avec vos classes. C'est gratuit et sans engagement.",
  },
  footer: {
    label: "Liens du pied de page",
    legal: "Fait en Algérie, pour les écoles algériennes",
  },
};

export type SiteCopy = typeof fr;

const ar: SiteCopy = {
  metaTitle: "مدرستي — تطبيق تسيير المدارس الخاصة والروضات",
  metaDescription:
    "مدرستي يساعد المدارس الخاصة والروضات في الجزائر على تسيير الغيابات والنقاط والمدفوعات وجدول الحصص، وعلى إعلام العائلات.",
  nav: {
    home: "مدرستي، العودة إلى الأعلى",
    main: "القائمة الرئيسية",
    features: "الخصائص",
    who: "لمن",
    how: "كيف يعمل",
    signin: "تسجيل الدخول",
    mySpace: "فضائي",
    trial: "تجربة مجانية",
    trialLong: "اطلبوا تجربة مجانية",
    open: "فتح القائمة",
    close: "إغلاق القائمة",
    language: "اللغة",
  },
  hero: {
    title: ["سيّروا مدرستكم، وأعلِموا ", "العائلات", "."],
    lead: "مدرستي هو تطبيق المدارس الخاصة والروضات: الغيابات والنقاط والمدفوعات وجدول الحصص والرسائل، في مكان واحد.",
    more: "اكتشفوا الخصائص",
    note: "التثبيت مجاني ودون التزام",
    dashboardAlt: "لوحة قيادة الإدارة: عدد التلاميذ، المستحقات، ما يجب معالجته والوصول إلى الوحدات",
    parentAlt: "الشاشة الرئيسية لوليّ على الهاتف: يوم طفله",
  },
  features: {
    title: "عمل كل يوم، أبسط",
    rows: [
      {
        title: "تلميذ غائب؟ عائلته تعلم فورًا",
        body: "يقوم الأستاذ بالمناداة في ثوانٍ، ويتلقى الأولياء إشعارًا على هواتفهم.",
        alt: "مناداة قسم: كل التلاميذ حاضرون وتلميذة واحدة غائبة",
      },
      {
        title: "كشوف النقاط تُحضَّر وحدها",
        body: "يُدخل الأساتذة النقاط، وتُحسب المعدلات حسب معاملاتكم. الكشف جاهز للطباعة.",
        alt: "كشف نقاط الفصل الأول لتلميذة، مع المعدلات والمعاملات",
      },
      {
        title: "تعرفون من دفع",
        body: "أصدروا مستحقات قسم كامل دفعة واحدة، وتابعوا غير المدفوع، وسلّموا وصلًا مرقّمًا باسم مدرستكم.",
        alt: "وصل دفع مرقّم باسم المدرسة",
      },
    ],
    push: ["غياب لينا اليوم", "السنة الرابعة أ"],
    modulesTitle: "كل الوحدات",
    modulesLead: "روضة أو مدرسة، تُفعّلون ما تحتاجونه فقط.",
  },
  roles: {
    title: "فضاء لكل واحد",
    items: [
      ["الإدارة", "كل المدرسة في شاشة واحدة: التلاميذ، المدفوعات، الغيابات، الإعلانات."],
      ["الأساتذة", "المناداة والنقاط والواجبات لأقسامهم فقط."],
      ["الأولياء", "يوم طفلهم، نتائجه وأقساطه."],
      ["التلاميذ", "حصصهم وواجباتهم ونقاطهم."],
    ],
  },
  steps: {
    title: "جاهز في ثلاث خطوات",
    items: [
      ["نُثبّت التطبيق معكم", "يُعِدّ فريقنا معكم الأقسام والمواد وجدول الحصص."],
      ["تسلّمون الرموز", "كل عائلة وكل أستاذ يستلم رمزًا شخصيًا لفتح حسابه."],
      ["الجميع يتابع", "على الهاتف أو الحاسوب، بالعربية أو الفرنسية أو الإنجليزية."],
    ],
  },
  closing: {
    title: "جرّبوا مدرستي في مدرستكم",
    lead: "اتركوا معلوماتكم، ونُثبّت التطبيق مع أقسامكم. مجانًا ودون التزام.",
  },
  footer: {
    label: "روابط أسفل الصفحة",
    legal: "صُنع في الجزائر، للمدارس الجزائرية",
  },
};

const en: SiteCopy = {
  metaTitle: "Madrasati — management app for private schools and daycares",
  metaDescription:
    "Madrasati helps private schools and daycares in Algeria manage absences, grades, payments and timetables, and keep families informed.",
  nav: {
    home: "Madrasati, back to top",
    main: "Main navigation",
    features: "Features",
    who: "Who it's for",
    how: "How it works",
    signin: "Sign in",
    mySpace: "My space",
    trial: "Free trial",
    trialLong: "Request a free trial",
    open: "Open menu",
    close: "Close menu",
    language: "Language",
  },
  hero: {
    title: ["Run your school, keep ", "families", " informed."],
    lead: "Madrasati is the app for private schools and daycares: absences, grades, payments, timetable and messages, in one place.",
    more: "See the features",
    note: "Free set-up, no commitment",
    dashboardAlt: "The head office dashboard: number of students, unpaid fees, items to handle and modules",
    parentAlt: "A parent's home screen on a phone: their child's day",
  },
  features: {
    title: "Everyday work, made simpler",
    rows: [
      {
        title: "A student is absent, the family knows",
        body: "The teacher takes the register in seconds. Parents get a notification on their phone.",
        alt: "A class register: every student present, one marked absent",
      },
      {
        title: "Report cards prepare themselves",
        body: "Teachers enter the grades, averages are worked out with your coefficients. The report card is ready to print.",
        alt: "A student's first-term report card, with averages and coefficients",
      },
      {
        title: "You know who has paid",
        body: "Bill a whole class at once, follow unpaid fees and hand over a numbered receipt in your school's name.",
        alt: "A numbered payment receipt in the school's name",
      },
    ],
    push: ["Lina is absent today", "Year 4 A"],
    modulesTitle: "All modules",
    modulesLead: "Daycare or school, you only turn on the ones you need.",
  },
  roles: {
    title: "Access for everyone",
    items: [
      ["Head office", "The whole school on one screen: students, payments, absences, announcements."],
      ["Teachers", "Register, grades and homework for their own classes, nothing else."],
      ["Parents", "Their child's day, results and fees."],
      ["Students", "Their lessons, homework and grades."],
    ],
  },
  steps: {
    title: "Ready in three steps",
    items: [
      ["We set it up with you", "Your classes, subjects and timetable are configured with our team."],
      ["You hand out the codes", "Each family and each teacher gets a personal code to open their account."],
      ["Everyone follows along", "On a phone or a computer, in French, Arabic or English."],
    ],
  },
  closing: {
    title: "Try Madrasati in your school",
    lead: "Leave us your details and we set up the app with your classes. It's free, with no commitment.",
  },
  footer: {
    label: "Footer links",
    legal: "Made in Algeria, for Algerian schools",
  },
};

const COPY: Record<Locale, SiteCopy> = { fr, ar, en };

export function siteCopy(locale: Locale): SiteCopy {
  return COPY[locale] ?? fr;
}
