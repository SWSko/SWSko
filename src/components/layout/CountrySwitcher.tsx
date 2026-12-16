import { useRouter, useRouterState } from "@tanstack/react-router";
import { ChevronDown, Globe } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { COUNTRY_LIST, countryFromPath, type CountryCode } from "@/lib/countries";
import { useHomeCountry } from "@/hooks/useHomeCountry";
import { equivalentPath } from "./nav-config";
import { useT } from "@/i18n";

/** Jeden prepínač krajiny pre celý web — menu potom ostáva rovnaké pre všetky krajiny. */
export default function CountrySwitcher({ onSwitch }: { onSwitch?: () => void } = {}) {
  const t = useT();
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [homeCountry, setHomeCountry] = useHomeCountry();
  const current: CountryCode = pathname === "/" ? homeCountry : countryFromPath(pathname);

  function select(code: CountryCode) {
    setHomeCountry(code);
    onSwitch?.();
    if (pathname === "/") return;
    const target = equivalentPath(pathname, current, code);
    if (target !== pathname) router.navigate({ to: target });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("common.country")}
        className="inline-flex h-9 shrink-0 items-center gap-0.5 rounded-md border border-border px-1.5 text-sm font-semibold text-muted-foreground outline-none transition-colors hover:text-foreground sm:gap-1 sm:px-2"
      >
        <Globe className="hidden h-4 w-4 sm:block" />
        {current}
        <ChevronDown className="h-3.5 w-3.5 shrink-0" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="z-[2100] w-48 border-border/60 bg-card/95 backdrop-blur"
      >
        {COUNTRY_LIST.map((c) => (
          <DropdownMenuItem
            key={c.code}
            onSelect={() => select(c.code)}
            className={`cursor-pointer ${c.code === current ? "text-primary" : ""}`}
          >
            <span className="w-8 font-semibold">{c.short}</span>
            <span>{c.name}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
