import { cn } from "@/lib/utils";

/**
 * Le symbole Madrasati : un carré d'encre, la marge rouge du cahier, un « m ».
 *
 * Dessiné en HTML plutôt qu'importé en image : il reste net à toutes les
 * tailles, suit la police chargée par l'application, et s'inverse (carré
 * papier, « m » encre) sur fond sombre sans second fichier.
 *
 * Proportions relevées sur le fichier de référence (public/brand/symbole.png) :
 * la marge est à 21 % du bord gauche et fait 3,6 % de large ; le « m »
 * commence juste après elle et repose sur le dernier tiers du carré.
 *
 * Règles de la charte : pas d'ombre, pas de dégradé, pas d'arrondi — et une
 * taille minimale de 24 px.
 */
export function LogoMark({
  size = 36,
  inverted = false,
  className,
}: {
  size?: number;
  /** Carré papier et « m » encre, pour un fond encre. */
  inverted?: boolean;
  className?: string;
}) {
  const px = Math.max(24, size);
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-block shrink-0 select-none overflow-hidden",
        inverted ? "bg-[#F5F1E9]" : "bg-encre",
        className,
      )}
      style={{ width: px, height: px }}
    >
      <span
        className="absolute inset-y-0 bg-marge"
        style={{ left: "21.4%", width: Math.max(2, px * 0.036) }}
      />
      <span
        className={cn(
          "absolute font-semibold leading-none",
          inverted ? "text-encre" : "text-[#F5F1E9]",
        )}
        style={{
          left: "29%",
          bottom: "21.5%",
          fontSize: px * 0.62,
          letterSpacing: "-0.02em",
        }}
      >
        m
      </span>
    </span>
  );
}

/**
 * Le logo complet : symbole, « madrasati », et « مدرستي » dessous.
 *
 * Le nom latin est en minuscules, comme sur le fichier de référence. Le nom
 * arabe reste à gauche sous le latin quelle que soit la langue de
 * l'interface : c'est un dessin, pas un texte qui suit le sens de lecture.
 */
export function Logo({
  size = 40,
  inverted = false,
  withArabic = true,
  className,
}: {
  size?: number;
  inverted?: boolean;
  withArabic?: boolean;
  className?: string;
}) {
  return (
    <span
      dir="ltr"
      className={cn("inline-flex items-center", className)}
      style={{ gap: size * 0.36 }}
      aria-label="Madrasati — مدرستي"
      role="img"
    >
      <LogoMark size={size} inverted={inverted} />
      <span className="flex flex-col items-start leading-none">
        <span
          className={cn(
            "font-semibold tracking-[-0.02em]",
            inverted ? "text-[#F5F1E9]" : "text-encre",
          )}
          style={{ fontSize: size * 0.72 }}
        >
          madrasati
        </span>
        {withArabic && (
          <span
            className={cn(
              "font-medium",
              inverted ? "text-[#F5F1E9]" : "text-encre",
            )}
            style={{ fontSize: size * 0.4, marginTop: size * 0.12 }}
          >
            مدرستي
          </span>
        )}
      </span>
    </span>
  );
}
