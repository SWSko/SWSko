import type { ReactNode } from "react";
import { CloudOff, Inbox, Loader2 } from "lucide-react";
import { useT } from "@/i18n";

/** Jednotné prázdne, chybové a načítavacie stavy naprieč stránkou. */

export function EmptyState({
  title,
  description,
  action,
}: {
  title?: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  const t = useT();
  const resolvedTitle = title ?? t("page.state.emptyTitle");
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card/40 p-8 text-center">
      <Inbox className="h-6 w-6 text-muted-foreground" aria-hidden />
      <p className="text-sm font-medium text-foreground">{resolvedTitle}</p>
      {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      {action}
    </div>
  );
}

export function DataError({
  title,
  description,
  action,
}: {
  title?: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  const t = useT();
  const resolvedTitle = title ?? t("page.state.errorTitle");
  const resolvedDescription = description ?? t("page.state.errorDesc");
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card/40 p-8 text-center">
      <CloudOff className="h-6 w-6 text-muted-foreground" aria-hidden />
      <p className="text-sm font-medium text-foreground">{resolvedTitle}</p>
      <p className="text-sm text-muted-foreground">{resolvedDescription}</p>
      {action}
    </div>
  );
}

export function LoadingState({ label }: { label?: string }) {
  const t = useT();
  return (
    <div className="flex items-center justify-center gap-2 p-8 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      {label ?? t("common.loading")}
    </div>
  );
}

/** Kostry namiesto prázdnych miest pri načítavaní zoznamov. */
export function SkeletonList({ rows = 9, columns = 3 }: { rows?: number; columns?: number }) {
  const grid =
    columns === 2 ? "sm:grid-cols-2" : columns === 1 ? "" : "sm:grid-cols-2 lg:grid-cols-3";
  return (
    <ul className={`grid gap-2 ${grid}`} aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <li
          key={i}
          className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/40 px-3 py-2"
        >
          <span className="h-4 w-2/3 animate-pulse rounded bg-muted" />
          <span className="h-4 w-12 animate-pulse rounded bg-muted" />
        </li>
      ))}
    </ul>
  );
}

export function SkeletonCards({
  count = 2,
  className = "",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={`grid gap-4 sm:grid-cols-2 ${className}`} aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-xl border border-border bg-card p-5">
          <div className="h-4 w-40 animate-pulse rounded bg-muted" />
          <div className="mt-3 h-10 w-28 animate-pulse rounded bg-muted" />
          <div className="mt-2 h-4 w-32 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}
