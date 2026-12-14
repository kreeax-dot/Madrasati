import { LogoMark } from "@/components/brand/Logo";
import { cn } from "@/lib/utils";

/**
 * Le symbole affiché pour une école : son propre logo si elle en a donné
 * un, sinon celui de Madrasati. Le logo est montré en entier, sur fond
 * blanc, sans être déformé ni recadré.
 */
export function SchoolMark({
  logoUrl,
  size = 32,
  className,
}: {
  logoUrl?: string | null;
  size?: number;
  className?: string;
}) {
  if (!logoUrl) return <LogoMark size={size} className={className} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={logoUrl}
      alt=""
      width={size}
      height={size}
      className={cn("shrink-0 rounded-md border border-trait bg-white object-contain p-0.5", className)}
      style={{ width: size, height: size }}
    />
  );
}
