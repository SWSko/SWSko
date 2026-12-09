import { Camera, MapPin } from "lucide-react";

export type ReportsView = "hlasenia" | "fotky";

/** Prepínač medzi mapou hlásení a fotogalériou. */
export function ReportsViewToggle({
  view,
  onChange,
}: {
  view: ReportsView;
  onChange: (v: ReportsView) => void;
}) {
  const items: Array<[ReportsView, string, typeof MapPin]> = [
    ["hlasenia", "Hlásenia", MapPin],
    ["fotky", "Fotky", Camera],
  ];
  return (
    <div
      role="tablist"
      aria-label="Hlásenia alebo fotky"
      className="mb-4 inline-flex rounded-lg border border-border bg-card/50 p-1"
    >
      {items.map(([id, label, Icon]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={view === id}
          onClick={() => onChange(id)}
          className={`inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-semibold transition ${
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

/** Zvolený pohľad z adresy (?zobrazit=fotky), aby sa dal poslať odkaz rovno na fotky. */
export function initialReportsView(): ReportsView {
  if (typeof window === "undefined") return "hlasenia";
  return new URLSearchParams(window.location.search).get("zobrazit") === "fotky"
    ? "fotky"
    : "hlasenia";
}

export function rememberReportsView(v: ReportsView) {
  const url = new URL(window.location.href);
  if (v === "fotky") url.searchParams.set("zobrazit", "fotky");
  else url.searchParams.delete("zobrazit");
  window.history.replaceState(window.history.state, "", url);
}
