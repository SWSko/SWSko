import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { MAP_BAR_LINKS, NAV, isLinkActive } from "./nav-config";

export default function MobileNav({
  onNavigate,
  pathname,
}: {
  onNavigate: () => void;
  pathname: string;
}) {
  const [openGroup, setOpenGroup] = useState<string | null>(
    () =>
      NAV.find((e) => e.kind === "group" && e.items.some((i) => pathname.startsWith(i.to)))
        ?.label ?? null,
  );

  return (
    <>
      <div className="mb-1">
        <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Mapy
        </p>
        <div className="grid grid-cols-2 gap-1">
          {MAP_BAR_LINKS.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              onClick={onNavigate}
              className="flex items-center gap-2 rounded-md border border-border/60 px-3 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
              activeProps={{
                className: "border-primary bg-primary text-primary-foreground",
              }}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </Link>
          ))}
        </div>
      </div>

      {NAV.map((entry) =>
        entry.kind === "link" ? (
          <Link
            key={entry.to}
            to={entry.to}
            onClick={onNavigate}
            className={`block rounded-md px-3 py-2 text-sm font-medium ${
              isLinkActive(entry, pathname)
                ? "bg-accent/60 text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {entry.label}
          </Link>
        ) : (
          <div key={entry.label}>
            <button
              type="button"
              aria-expanded={openGroup === entry.label}
              onClick={() => setOpenGroup((g) => (g === entry.label ? null : entry.label))}
              className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                entry.items.some((i) => pathname.startsWith(i.to))
                  ? "bg-accent/60 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {entry.label}
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  openGroup === entry.label ? "rotate-180" : ""
                }`}
              />
            </button>
            {openGroup === entry.label ? (
              <div className="ml-3 mt-1 space-y-0.5 border-l border-border/60 pl-2">
                {entry.items.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={onNavigate}
                    activeProps={{ className: "text-primary bg-accent/60" }}
                    inactiveProps={{ className: "text-muted-foreground hover:text-foreground" }}
                    className="block rounded-md px-3 py-2"
                  >
                    <span className="block text-sm font-medium">{item.label}</span>
                    <span className="block text-xs text-muted-foreground">{item.desc}</span>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        ),
      )}
    </>
  );
}