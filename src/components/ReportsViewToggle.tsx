import { Camera, MapPin, Snowflake } from "lucide-react";

export type ReportsView = "hlasenia" | "fotky" | "sneh";

/** Prepínač medzi mapou hlásení, fotogalériou a snehovou pokrývkou. */
export function ReportsViewToggle({
  view,
  onChange,
  withSnow = false,
}: {
  view: ReportsView;
  onChange: (v: ReportsView) => void;
  /** záložka Snehová pokrývka (len Slovensko) */
  withSnow?: boolean;
}) {
  const items: Array<[ReportsView, string, typeof MapPin]> = [
    ["hlasenia", "Hlásenia", MapPin],
    ["fotky", "Fotky", Camera],
    ...(withSnow
      ? ([["sneh", "Sneh", Snowflake]] as Array<[ReportsView, string, typeof MapPin]>)
      : []),
  ];
  return (
    <div
      role="tablist"
      aria-label="Hlásenia, fotky alebo sneh"
      className="mb-4 inline-flex rounded-lg border border-border bg-card/50 p-1"
    >
      {items.map(([id, label, Icon]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={view === id}
          onClick={() => onChange(id)}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold transition sm:px-4 ${
            view === id
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Icon className="h-4 w-4" />
          {label}
        </button>
      ))}
    </div>
  );
}

/** Zvolený pohľad z adresy (?zobrazit=fotky / sneh), aby sa dal poslať odkaz rovno naň. */
export function initialReportsView(): ReportsView {
  if (typeof window === "undefined") return "hlasenia";
  const v = new URLSearchParams(window.location.search).get("zobrazit");
  return v === "fotky" || v === "sneh" ? v : "hlasenia";
}

export function rememberReportsView(v: ReportsView) {
  const url = new URL(window.location.href);
  if (v !== "hlasenia") url.searchParams.set("zobrazit", v);
  else url.searchParams.delete("zobrazit");
  window.history.replaceState(window.history.state, "", url);
}
