import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon, Loader2Icon, type LucideIcon } from "lucide-react";

const nf = new Intl.NumberFormat("sk-SK");
export const fmtNum = (n: number) => nf.format(n);

/** Spoločný rámec štatistických stránok v administrácii. */
export function StatsPage({
  icon: Icon,
  title,
  desc,
  loading,
  error,
  children,
}: {
  icon: LucideIcon;
  title: string;
  desc: string;
  loading: boolean;
  error: boolean;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <Link
        to="/admin"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Späť do administrácie
      </Link>
      <header className="mt-4 flex items-start gap-3">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
        </div>
      </header>
      {loading && (
        <div className="mt-8 flex justify-center">
          <Loader2Icon className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {error && (
        <p className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          Štatistiku sa nepodarilo načítať. Skús stránku obnoviť.
        </p>
      )}
      {children}
    </div>
  );
}

export function Kpi({
  label,
  value,
  hint,
  small = false,
}: {
  label: string;
  value: number | string;
  hint?: string;
  /** menšie písmo, keď je hodnotou názov a nie číslo */
  small?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-border/60 bg-card/50 p-4">
      <div className="text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
      <div
        className={`mt-1.5 truncate font-bold tabular-nums ${small ? "text-lg sm:text-2xl" : "text-2xl sm:text-3xl"}`}
      >
        {typeof value === "number" ? fmtNum(value) : value}
      </div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function Toggle<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex flex-wrap rounded-lg border border-border/60 p-0.5"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
            value === o.value
              ? "bg-primary/15 text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Card({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`min-w-0 rounded-xl border border-border/60 bg-card/40 p-4 ${className}`}>
      {title && <h2 className="mb-3 text-sm font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

/** Farebná bodka do legendy grafu. */
export function Dot({ color }: { color: string }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
      style={{ background: color }}
    />
  );
}

/** Zoznam s vodorovnými pruhmi – pre rebríčky. */
export function BarList({
  rows,
  empty,
}: {
  rows: { label: string; value: number; note?: string }[];
  empty: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ol className="space-y-2">
      {rows.map((r, i) => (
        <li
          key={`${r.label}:${i}`}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3"
        >
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 text-sm">
              <span className="truncate font-medium">{r.label}</span>
              {r.note && <span className="shrink-0 text-xs text-muted-foreground">{r.note}</span>}
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted/40">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${(r.value / max) * 100}%` }}
              />
            </div>
          </div>
          <span className="text-sm font-semibold tabular-nums">{fmtNum(r.value)}</span>
        </li>
      ))}
    </ol>
  );
}
