import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { BookOpen, Bug, CircleHelp } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { helpForPath } from "@/lib/help";
import { cn } from "@/lib/utils";

/**
 * Otáznik v hlavičke: krátka nápoveda k stránke, na ktorej návštevník práve je.
 * Na mobile sa vysunie zdola, na počítači sa otvorí v strede. Mapa pod ňou ostane, ako bola.
 */
export default function HelpButton({ iconClassName = "h-4 w-4" }: { iconClassName?: string }) {
  const [open, setOpen] = useState(false);
  const { pathname, searchStr } = useRouterState({ select: (s) => s.location });
  const help = helpForPath(pathname, searchStr);
  if (!help) return null;
  const close = () => setOpen(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        aria-label={`Nápoveda: ${help.title}`}
        title="Nápoveda k tejto stránke"
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
      >
        <CircleHelp className={iconClassName} aria-hidden />
      </DialogTrigger>
      <DialogContent
        className={cn(
          "max-h-[85dvh] gap-0 overflow-y-auto rounded-2xl p-5 text-left sm:p-6 sm:rounded-2xl",
          "max-sm:bottom-0 max-sm:top-auto max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))]",
        )}
      >
        <DialogTitle className="flex items-center gap-2 pr-8 text-lg font-bold">
          <CircleHelp className="h-5 w-5 shrink-0 text-primary" aria-hidden />
          {help.title}
        </DialogTitle>
        <DialogDescription className="mt-2 text-sm text-foreground/90">
          {help.what}
        </DialogDescription>
        <dl className="mt-4 space-y-3 border-t border-border/60 pt-4">
          {help.tips.map((tip) => (
            <div key={tip.title}>
              <dt className="text-sm font-semibold">{tip.title}</dt>
              <dd className="mt-0.5 text-sm text-muted-foreground">{tip.text}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Link
            to="/navod"
            hash={help.id}
            onClick={close}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <BookOpen className="h-4 w-4" aria-hidden />
            Otvoriť v návode
          </Link>
          <Link
            to="/nahlasit-chybu"
            search={{ z: pathname } as never}
            onClick={close}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
          >
            <Bug className="h-4 w-4" aria-hidden />
            Niečo nefunguje
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
