import type { CountryCode } from "@/lib/countries";
import { useT } from "@/i18n";

/** Prepínač krajiny na úvodnej obrazovke. */
export default function HomeCountryTabs({
  value,
  onChange,
}: {
  value: CountryCode;
  onChange: (c: CountryCode) => void;
}) {
  const t = useT();
  const ITEMS: { code: CountryCode; label: string; title: string }[] = [
    { code: "SK", label: "SK", title: t("home.countryTabs.sk") },
    { code: "CZ", label: "CZ", title: t("home.countryTabs.cz") },
    { code: "AT", label: "AT", title: t("home.countryTabs.at") },
    { code: "PL", label: "PL", title: t("home.countryTabs.pl") },
    { code: "HU", label: "HU", title: t("home.countryTabs.hu") },
  ];
  return (
    <div
      role="tablist"
      aria-label={t("home.countryTabs.aria")}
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
