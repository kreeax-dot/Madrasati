import { subjectColor } from "@/lib/subject-color";
import { cn } from "@/lib/utils";

/** Le petit carré de couleur d'une matière. Voir `lib/subject-color.ts`. */
export function SubjectDot({
  subject,
  className,
}: {
  subject: string | null | undefined;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn("subject-dot", className)}
      style={{ backgroundColor: subjectColor(subject) }}
    />
  );
}

/**
 * Étiquette de matière : carré de couleur + nom en capitales espacées,
 * comme en tête des cartes de devoirs (« ■ MATHÉMATIQUES »).
 */
export function SubjectLabel({
  subject,
  suffix,
  className,
}: {
  subject: string;
  /** Complément après un point médian : la classe, par exemple. */
  suffix?: string | null;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "flex min-w-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-texte-2",
        className,
      )}
    >
      <SubjectDot subject={subject} />
      <span className="truncate">
        {subject}
        {suffix ? ` · ${suffix}` : ""}
      </span>
    </p>
  );
}
