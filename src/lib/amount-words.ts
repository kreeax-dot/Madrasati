/**
 * Montant en toutes lettres, en français.
 *
 * Un reçu algérien porte traditionnellement la mention « arrêté à la somme
 * de … ». C'est ce qui fait la différence entre un bout de papier imprimé et
 * un document que le parent range — et c'est exactement le genre de détail
 * que les concurrents ne soignent pas.
 */

const UNITS = [
  "zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit",
  "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize",
  "dix-sept", "dix-huit", "dix-neuf",
];

const TENS = [
  "", "", "vingt", "trente", "quarante", "cinquante", "soixante",
  "soixante", "quatre-vingt", "quatre-vingt",
];

function below100(n: number): string {
  if (n < 20) return UNITS[n];
  const t = Math.floor(n / 10);
  const u = n % 10;

  // 70-79 et 90-99 se construisent sur soixante-dix / quatre-vingt-dix.
  if (t === 7 || t === 9) {
    const base = TENS[t];
    const rest = below100(10 + u);
    return u === 1 && t === 7 ? `${base} et onze` : `${base}-${rest}`;
  }
  if (u === 0) return t === 8 ? "quatre-vingts" : TENS[t];
  if (u === 1 && t !== 8) return `${TENS[t]} et un`;
  return `${TENS[t]}-${UNITS[u]}`;
}

function below1000(n: number): string {
  if (n < 100) return below100(n);
  const h = Math.floor(n / 100);
  const rest = n % 100;
  const head = h === 1 ? "cent" : `${UNITS[h]} cent`;
  if (rest === 0) return h === 1 ? "cent" : `${head}s`;
  return `${head} ${below1000(rest)}`;
}

/** Convertit un entier positif en toutes lettres. */
export function numberToFrenchWords(value: number): string {
  const n = Math.floor(Math.abs(value));
  if (n === 0) return UNITS[0];

  const parts: string[] = [];
  const scales: [number, string, string][] = [
    [1_000_000_000, "milliard", "milliards"],
    [1_000_000, "million", "millions"],
    [1_000, "mille", "mille"],
  ];

  let rest = n;
  for (const [size, singular, plural] of scales) {
    const count = Math.floor(rest / size);
    if (count > 0) {
      // « mille » est invariable et ne prend jamais « un » devant.
      if (size === 1_000 && count === 1) parts.push(singular);
      else parts.push(`${below1000(count)} ${count > 1 ? plural : singular}`);
      rest %= size;
    }
  }
  if (rest > 0) parts.push(below1000(rest));

  return parts.join(" ");
}

/** « douze mille cinq cents dinars algériens » */
export function amountInWords(amount: number, currency = "dinars algériens") {
  const whole = Math.floor(Math.abs(amount));
  const cents = Math.round((Math.abs(amount) - whole) * 100);
  const head = `${numberToFrenchWords(whole)} ${currency}`;
  if (cents === 0) return head;
  return `${head} et ${numberToFrenchWords(cents)} centimes`;
}
