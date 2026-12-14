import { Facebook, Globe, Instagram } from "lucide-react";
import type { SchoolSocials } from "@/lib/school-branding";
import { cn } from "@/lib/utils";

/** TikTok n'existe pas dans le jeu d'icônes : tracé à la main, même trait. */
function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
      <path d="M14 3c.6 2.6 2.4 4.2 5 4.5" />
    </svg>
  );
}

const ITEMS = [
  { key: "facebook", label: "Facebook", Icon: Facebook },
  { key: "instagram", label: "Instagram", Icon: Instagram },
  { key: "tiktok", label: "TikTok", Icon: TikTokIcon },
  { key: "website", label: "Web", Icon: Globe },
] as const;

/**
 * Les réseaux d'une école, en boutons. Chaque lien s'ouvre à part, pour que
 * revenir à l'application reste un simple retour.
 */
export function SocialLinks({
  socials,
  websiteLabel,
  className,
}: {
  socials: SchoolSocials;
  websiteLabel: string;
  className?: string;
}) {
  const items = ITEMS.filter((i) => socials[i.key]);
  if (items.length === 0) return null;
  return (
    <ul className={cn("flex flex-wrap gap-2", className)}>
      {items.map(({ key, label, Icon }) => (
        <li key={key}>
          <a
            href={socials[key]}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ghost px-3 py-2 text-[13px]"
          >
            <Icon className="h-4 w-4 text-encre" strokeWidth={1.6} />
            {key === "website" ? websiteLabel : label}
          </a>
        </li>
      ))}
    </ul>
  );
}
