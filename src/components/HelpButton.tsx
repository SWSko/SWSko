import { Suspense, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { CircleHelp } from "lucide-react";
import { hasHelp } from "@/lib/has-help";
import { lazyRetry } from "@/lib/lazy-retry";

const loadDialog = () => import("@/components/HelpDialog");
const HelpDialog = lazyRetry(loadDialog);

/**
 * Otáznik v hlavičke: krátka nápoveda k stránke, na ktorej návštevník práve je.
 * Na mobile sa vysunie zdola, na počítači sa otvorí v strede. Mapa pod ňou ostane, ako bola.
 */
export default function HelpButton({ iconClassName = "h-4 w-4" }: { iconClassName?: string }) {
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const { pathname, searchStr } = useRouterState({ select: (s) => s.location });
  if (!hasHelp(pathname)) return null;

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Nápoveda k tejto stránke"
        title="Nápoveda k tejto stránke"
        onPointerEnter={() => void loadDialog().catch(() => undefined)}
        onClick={() => {
          setUsed(true);
          setOpen(true);
        }}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
      >
        <CircleHelp className={iconClassName} aria-hidden />
      </button>
      {used ? (
        <Suspense fallback={null}>
          <HelpDialog
            pathname={pathname}
            search={searchStr}
            open={open}
            onOpenChange={setOpen}
            onReturnFocus={() => button.current?.focus()}
          />
        </Suspense>
      ) : null}
    </>
  );
}
