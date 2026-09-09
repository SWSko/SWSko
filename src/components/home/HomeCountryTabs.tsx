import type { CountryCode } from "@/lib/reports.functions";

const ITEMS: { code: CountryCode; label: string; title: string }[] = [
  { code: "SK", label: "SK", title: "Slovensko" },
  { code: "CZ", label: "CZ", title: "Česko" },
  { code: "AT", label: "AT", title: "Rakúsko" },
];

/** Prepínač krajiny na úvodnej obrazovke. */
export default function HomeCountryTabs({
  value,
  onChange,
}: {
  value: CountryCode;
  onChange: (c: CountryCode) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Krajina"
      className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-card/60 p-1 backdrop-blur"
    >
      {ITEMS.map((it) => {
        const active = it.code === value;
        return (
          <button
            key={it.code}
            type="button"
            role="tab"
            aria-selected={active}
            title={it.title}
            onClick={() => onChange(it.code)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              active
                ? "bg-gradient-primary text-primary-foreground shadow-glow"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}
