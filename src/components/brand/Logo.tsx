import { cn } from "@/lib/utils";

/**
 * Le symbole Madrasati (v51) : un carré d'encre aux coins adoucis, la marge
 * rouge du cahier, un « m » en Nunito, et une tranche dessous comme les
 * boutons « autocollant ».
 *
 * Dessiné en HTML plutôt qu'importé en image : il reste net à toutes les
 * tailles, suit la police chargée par l'application, et s'inverse (carré
 * crème, « m » encre) sur fond sombre sans second fichier.
 *
 * Proportions : la marge est à 21,4 % du bord gauche et fait 5,5 % de large ;
 * le « m » commence juste après elle. Rayon 20 % du côté, tranche 7 %.
 * `flat` retire la tranche (impression, tampon, document officiel).
 * Taille minimale : 24 px.
 */
export function LogoMark({
  size = 36,
  inverted = false,
  flat = false,
  className,
}: {
  size?: number;
  /** Carré crème et « m » encre, pour un fond encre. */
  inverted?: boolean;
  /** Sans la tranche « autocollant ». */
  flat?: boolean;
  className?: string;
}) {
  const px = Math.max(24, size);
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-block shrink-0 select-none overflow-hidden",
        inverted ? "bg-[#F5F1E8]" : "bg-encre",
        className,
      )}
      style={{
        width: px,
        height: px,
        borderRadius: px * 0.2,
        boxShadow: flat ? undefined : `0 ${Math.max(2, Math.round(px * 0.07))}px 0 ${inverted ? "#C9BFA8" : "#14295A"}`,
      }}
    >
      <span
        className="absolute inset-y-0 bg-marge"
        style={{ left: "21.4%", width: Math.max(2, px * 0.055) }}
      />
      <span
        className={cn(
          "absolute font-display font-black leading-none",
          inverted ? "text-encre" : "text-[#F5F1E8]",
        )}
        style={{
          left: "27%",
          bottom: "17%",
          fontSize: px * 0.66,
          letterSpacing: "-0.03em",
        }}
      >
        m
      </span>
    </span>
  );
}

/**
 * Le logo complet : symbole, « madrasati » en Nunito avec le point du « i »
 * en crayon jaune, et « مدرستي » dessous.
 *
 * Le jaune ne sert QU'À ce point. Le nom arabe reste à gauche sous le latin
 * quelle que soit la langue de l'interface : c'est un dessin, pas un texte
 * qui suit le sens de lecture.
 */
export function Logo({
  size = 40,
  inverted = false,
  withArabic = true,
  flat = false,
  className,
}: {
  size?: number;
  inverted?: boolean;
  withArabic?: boolean;
  flat?: boolean;
  className?: string;
}) {
  const dot = size * 0.15;
  return (
    <span
      dir="ltr"
      className={cn("inline-flex items-center", className)}
      style={{ gap: size * 0.32 }}
      aria-label="Madrasati — مدرستي"
      role="img"
    >
      <LogoMark size={size} inverted={inverted} flat={flat} />
      <span className="flex flex-col items-start leading-none">
        <span
          className={cn(
            "font-display font-black tracking-[-0.025em]",
            inverted ? "text-[#F5F1E8]" : "text-encre",
          )}
          style={{ fontSize: size * 0.74 }}
        >
          madrasat
          <span className="relative inline-block">
            ı
            <span
              aria-hidden
              className="absolute left-1/2 bg-[#F2B200]"
              style={{
                top: size * 0.05,
                width: dot,
                height: dot,
                borderRadius: dot * 0.2,
                transform: "translateX(-50%) rotate(8deg)",
              }}
            />
          </span>
        </span>
        {withArabic && (
          <span
            className={cn("font-bold", inverted ? "text-[#F5F1E8]" : "text-encre")}
            style={{ fontSize: size * 0.4, marginTop: size * 0.12 }}
          >
            مدرستي
          </span>
        )}
      </span>
    </span>
  );
}
