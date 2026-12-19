/**
 * Une couleur par matière — les « crayons » de la charte.
 *
 * La couleur vive ne sert QU'À ÇA, et seulement en petit repère (un carré
 * de 8 px devant le nom de la matière). Jamais en fond de carte : c'est ce
 * qui distinguait l'ancienne interface, et ce qu'on a retiré.
 *
 * La couleur se DÉDUIT du nom de la matière, sans réglage ni table : « Arabe »
 * a la même couleur dans l'emploi du temps, les devoirs, les examens et les
 * notes, pour toutes les écoles, sans que personne ait à la choisir. Le nom
 * est replié (casse, accents, espaces) pour que « Français » et « francais »
 * tombent sur le même crayon.
 *
 * Pas de rouge dans la palette : le rouge est la marge, réservée à l'urgent.
 */
// v51 : les mêmes crayons que le site public (app/site.css, --c-*), pour
// qu'une matière ait la même couleur sur le site, dans les vidéos et dans
// l'application.
const CRAYONS = [
  "#EE8A1F", // orange
  "#7B4FD6", // violet
  "#2E9E5B", // vert
  "#1597C4", // cyan
  "#F2B200", // jaune
  "#E05297", // rose
  "#3B6FD4", // bleu
  "#8A6A4F", // brun
] as const;

function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Les matières les plus courantes ont leur crayon attitré, choisi pour que
 * deux matières d'une même journée ne se confondent pas. Un simple hachage
 * donnait la même couleur aux mathématiques et à l'éveil scientifique.
 * Les autres matières passent par le hachage.
 */
const KNOWN: [RegExp, string][] = [
  [/^math/, "#F2B200"],
  [/^arab|عرب/, "#2E9E5B"],
  [/^fran|^langage|^lecture|^dict/, "#7B4FD6"],
  [/^angl/, "#E05297"],
  [/^eveil|^scien|^physi|^svt/, "#EE8A1F"],
  [/^informat/, "#1597C4"],
  [/islam|^coran|^quran/, "#3B6FD4"],
  [/^hist|^geo/, "#8A6A4F"],
  [/^tamazi|^amazi/, "#5A9E9A"],
  [/^sport|^eps|^educ.*phys/, "#9C6ADE"],
  [/^dessin|^art|^musi/, "#D46A8C"],
  [/civi/, "#6F8F3A"],
];

export function subjectColor(subject: string | null | undefined): string {
  const key = fold(subject ?? "");
  if (!key) return "#A09B90";
  for (const [re, color] of KNOWN) if (re.test(key)) return color;
  let h = 0;
  for (let i = 0; i < key.length; i++) {
    h = (h * 31 + key.charCodeAt(i)) >>> 0;
  }
  return CRAYONS[h % CRAYONS.length];
}
