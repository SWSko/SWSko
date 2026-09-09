import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NAV, isLinkActive, linkClass } from "./nav-config";

export default function DesktopNav({ pathname }: { pathname: string }) {
  return (
    <>
      {NAV.map((entry) =>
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
            {entry.shortLabel ? (
              <>
                <span className="2xl:hidden">{entry.shortLabel}</span>
                <span className="hidden 2xl:inline">{entry.label}</span>
              </>
            ) : (
              entry.label
            )}
          </Link>
        ) : (
          <DropdownMenu key={entry.label}>
            <DropdownMenuTrigger
              className={`${linkClass} inline-flex items-center gap-1 outline-none ${
                entry.items.some((i) => pathname.startsWith(i.to))
                  ? "bg-accent/60 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {entry.shortLabel ? (
                <>
                  <span className="2xl:hidden">{entry.shortLabel}</span>
                  <span className="hidden 2xl:inline">{entry.label}</span>
                </>
              ) : (
                entry.label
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
                    <span className="text-sm font-medium text-foreground">{item.label}</span>
                    <span className="text-xs text-muted-foreground">{item.desc}</span>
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