import { cn } from "@/lib/utils";

/**
 * Card, Badge, Avatar, Skeleton and EmptyState (2026-12 redesign).
 * Cards are calm surfaces: white on paper, one hairline and a soft neutral shadow, never a heavy outline,
 * and never a card inside a card.
 */

export function Card({ as: Tag = "div", interactive = false, className, ...rest }: React.HTMLAttributes<HTMLElement> & { as?: "div" | "article" | "section" | "li"; interactive?: boolean }) {
  return (
    <Tag
      className={cn(
        "rounded-card border border-line bg-white shadow-e1",
        interactive && "transition-shadow duration-2 ease-out hover:shadow-e2",
        className
      )}
      {...rest}
    />
  );
}

export type BadgeTone = "neutral" | "ink" | "yellow" | "sky" | "mint" | "peach" | "pink" | "accent";
const TONE: Record<BadgeTone, string> = {
  neutral: "bg-paper-deep text-ink",
  ink: "bg-ink text-white",
  yellow: "bg-hl-yellow text-ink",
  sky: "bg-hl-sky text-ink",
  mint: "bg-hl-mint text-ink",
  peach: "bg-hl-peach text-ink",
  pink: "bg-hl-pink text-ink",
  accent: "bg-accent/10 text-accent",
};

/** Small label: platform, tag, status. Sentence case, 12px, never a micro uppercase label. */
export function Badge({ tone = "neutral", className, ...rest }: React.HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return <span className={cn("inline-flex h-6 max-w-full items-center gap-1 truncate rounded-full px-2.5 text-caption font-bold", TONE[tone], className)} {...rest} />;
}

const AVATAR_SIZE = { sm: "h-8 w-8 text-caption", md: "h-10 w-10 text-small", lg: "h-14 w-14 text-body" } as const;

/** Photo when there is one, otherwise the first letters of the name on paper. */
export function Avatar({ name, src, size = "md", className }: { name: string; src?: string | null; size?: keyof typeof AVATAR_SIZE; className?: string }) {
  const initials = (name || "?")
    .replace(/^@/, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-paper-deep font-extrabold text-ink", AVATAR_SIZE[size], className)}>
      {src ? (
        <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />
      ) : (
        initials
      )}
    </span>
  );
}

/** Loading placeholder. Give it the final size so nothing jumps when content arrives. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("block rounded-control bg-paper-deep", className)} />;
}

/** Empty, error or "nothing yet" state: what happened, and one way forward. */
export function EmptyState({
  icon,
  title,
  body,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  body?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      {icon && <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-hl-yellow text-ink">{icon}</span>}
      <p className="text-title text-ink">{title}</p>
      {body && <p className="mt-1.5 max-w-sm text-small text-pencil">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
