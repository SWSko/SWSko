import { MAP_SCOPES, SCOPE_LABEL_KEY, type MapScope } from "@/lib/map-scope";
import { useT } from "@/i18n";

/** Prepínač oblasti nad mapou: Slovensko / Stredná Európa / Celá Európa. */
export default function ScopeTabs({
  value,
  onChange,
  className = "",
}: {
  value: MapScope;
  onChange: (s: MapScope) => void;
  className?: string;
}) {
  const t = useT();
  return (
    <div
      role="tablist"
      aria-label={t("map.scope.aria")}
      className={`inline-flex w-full items-center gap-1 rounded-xl border border-border/60 bg-card/60 p-1 backdrop-blur sm:w-auto ${className}`}
    >
      {MAP_SCOPES.map((s) => {
        const active = s === value;
        return (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(s)}
            className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-none ${
              active
                ? "bg-gradient-primary text-primary-foreground shadow-glow"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            {t(SCOPE_LABEL_KEY[s])}
          </button>
        );
      })}
    </div>
  );
}
