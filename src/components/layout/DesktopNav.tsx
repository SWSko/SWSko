import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { navFor, isLinkActive, linkClass } from "./nav-config";
import { countryFromPath } from "@/lib/countries";
import { useHomeCountry } from "@/hooks/useHomeCountry";
import { useT } from "@/i18n";

export default function DesktopNav({ pathname }: { pathname: string }) {
  const t = useT();
  const [homeCountry] = useHomeCountry();
  const nav = navFor(pathname === "/" ? homeCountry : countryFromPath(pathname));

  return (
    <>
      {nav.map((entry) =>
        entry.kind === "link" ? (
          <Link
            key={entry.to}
            to={entry.to}
            className={`${linkClass} ${
              isLinkActive(entry, pathname)
                ? "bg-accent/60 text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {entry.shortLabelKey ? (
              <>
                <span className="2xl:hidden">{t(entry.shortLabelKey)}</span>
                <span className="hidden 2xl:inline">{t(entry.labelKey)}</span>
              </>
            ) : (
              t(entry.labelKey)
            )}
          </Link>
        ) : (
          <DropdownMenu key={entry.id}>
            <DropdownMenuTrigger
              className={`${linkClass} inline-flex items-center gap-1 outline-none ${
                entry.items.some((i) => pathname.startsWith(i.to))
                  ? "bg-accent/60 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {entry.shortLabelKey ? (
                <>
                  <span className="2xl:hidden">{t(entry.shortLabelKey)}</span>
                  <span className="hidden 2xl:inline">{t(entry.labelKey)}</span>
                </>
              ) : (
                t(entry.labelKey)
              )}
              <ChevronDown className="h-3.5 w-3.5 shrink-0" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="z-[2100] w-72 border-border/60 bg-card/95 backdrop-blur"
            >
              {entry.items.map((item) => (
                <DropdownMenuItem key={item.to} asChild className="cursor-pointer">
                  <Link to={item.to} className="flex flex-col items-start gap-0.5 py-2">
                    <span className="text-sm font-medium text-foreground">{t(item.labelKey)}</span>
                    <span className="text-xs text-muted-foreground">{t(item.descKey)}</span>
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      )}
    </>
  );
}
