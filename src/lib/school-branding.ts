/**
 * Logo et réseaux sociaux d'une école, réglés par le super-admin.
 *
 *   schools.logo_url        → le logo, téléversé dans le bucket `photos`
 *   features.socials        → { facebook, instagram, tiktok, website }
 *
 * Les adresses sont relues ici et ne passent que si elles commencent par
 * https:// : un lien mal saisi ne doit jamais devenir un lien cassé, ni un
 * `javascript:` affiché dans l'application.
 */
export type SchoolSocials = {
  facebook?: string;
  instagram?: string;
  tiktok?: string;
  website?: string;
};

export const SOCIAL_KEYS = ["facebook", "instagram", "tiktok", "website"] as const;

export function cleanUrl(raw: unknown): string | undefined {
  const v = String(raw ?? "").trim();
  if (!v) return undefined;
  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "https:" && u.protocol !== "http:") return undefined;
    if (!u.hostname.includes(".")) return undefined;
    return u.toString();
  } catch {
    return undefined;
  }
}

export function schoolSocials(features: unknown): SchoolSocials {
  const f = (features ?? {}) as Record<string, unknown>;
  const raw = (f.socials ?? {}) as Record<string, unknown>;
  const out: SchoolSocials = {};
  for (const k of SOCIAL_KEYS) {
    const v = cleanUrl(raw[k]);
    if (v) out[k] = v;
  }
  return out;
}

export function hasSocials(s: SchoolSocials): boolean {
  return SOCIAL_KEYS.some((k) => !!s[k]);
}
