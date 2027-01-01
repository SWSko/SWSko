import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { ChevronDown, Loader2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createActionStore, type ActionStore, type MapActionItem } from "@/lib/map-actions";

/** Koľko akcií sa ešte zobrazí ako samostatné tlačidlá; viac ich ide do výberu. */
const MAX_BUTTONS = 2;

const ActionsContext = createContext<ActionStore | null>(null);

/** Stránka mapy: akcie z ktoréhokoľvek miesta stránky sa zídu v jednom `MapActionBar`. */
export function MapActionsProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createActionStore);
  return <ActionsContext.Provider value={store}>{children}</ActionsContext.Provider>;
}

type MapActionProps = {
  label: string;
  /** presnejší názov do výberu, kde je akcií viac */
  menuLabel?: string;
  icon: LucideIcon;
  /** poradie vo výbere */
  order?: number;
  busy?: boolean;
  disabled?: boolean;
  /** priebeh dlhšej prípravy */
  progress?: string;
  onSelect: () => void;
};

/** Akcia mapy (stiahnutie obrázka, videa). Mimo stránky mapy je to obyčajné tlačidlo. */
export function MapAction({
  label,
  menuLabel = label,
  icon,
  order = 0,
  busy = false,
  disabled = false,
  progress = "",
  onSelect,
}: MapActionProps) {
  const store = useContext(ActionsContext);
  const id = useId();
  const latest = useRef(onSelect);
  useEffect(() => {
    latest.current = onSelect;
  });
  useEffect(() => {
    store?.set({
      id,
      label,
      menuLabel,
      icon,
      order,
      busy,
      disabled,
      progress,
      run: () => latest.current(),
    });
  }, [store, id, label, menuLabel, icon, order, busy, disabled, progress]);
  useEffect(() => () => store?.remove(id), [store, id]);

  if (store) return null;
  return <ActionButton icon={icon} label={label} busy={busy} disabled={disabled} run={onSelect} />;
}

function ActionButton({
  icon: Icon,
  label,
  busy,
  disabled,
  run,
}: Pick<MapActionItem, "icon" | "label" | "busy" | "disabled" | "run">) {
  return (
    <Button type="button" variant="outline" size="sm" disabled={busy || disabled} onClick={run}>
      {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Icon className="mr-2 h-4 w-4" />}
      {label}
    </Button>
  );
}

/** Ponuka sa otvára nadol: ak pod tlačidlom nie je miesto, stránka sa posunie. */
function makeRoomBelow(button: HTMLButtonElement | null) {
  // počká, kým sa ponuka vykreslí a dá sa zmerať
  requestAnimationFrame(() => {
    const menu = button && document.getElementById(button.getAttribute("aria-controls") ?? "");
    if (!menu) return;
    const BOTTOM_BAR = 96; // spodná lišta na mobile a tlačidlo Nahlásiť
    const missing =
      button.getBoundingClientRect().bottom + menu.offsetHeight + BOTTOM_BAR - window.innerHeight;
    if (missing > 0) window.scrollBy({ top: missing, behavior: "smooth" });
  });
}

const NONE: MapActionItem[] = [];
const noop = () => () => {};

/** Miesto pod mapou, kde sa akcie zobrazia. `children` sú akcie samotnej mapy. */
export function MapActionBar({ children }: { children?: ReactNode }) {
  const store = useContext(ActionsContext);
  const items = useSyncExternalStore(
    store?.subscribe ?? noop,
    store?.get ?? (() => NONE),
    () => NONE,
  );
  const trigger = useRef<HTMLButtonElement>(null);
  const running = items.find((a) => a.busy);
  return (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-2 empty:hidden">
      {children}
      {items.length > MAX_BUTTONS ? (
        // modal={false}: po výbere sa otvára dialóg a zatvárajúce sa menu by stránku zablokovalo
        <DropdownMenu modal={false} onOpenChange={(open) => open && makeRoomBelow(trigger.current)}>
          <DropdownMenuTrigger asChild>
            <Button
              ref={trigger}
              type="button"
              variant="outline"
              disabled={!!running}
              className="min-h-11 w-full max-w-xs justify-between"
            >
              <span className="truncate">{running ? running.menuLabel : "Vykonať akciu"}</span>
              {running ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            // vždy nadol, nikdy cez mapu; z-index nad vrstvami mapy
            side="bottom"
            align="center"
            avoidCollisions={false}
            className="z-[1200] max-h-none w-[var(--radix-dropdown-menu-trigger-width)]"
          >
            {items.map(({ id, icon: Icon, menuLabel, disabled, run }) => (
              <DropdownMenuItem
                key={id}
                disabled={disabled}
                onSelect={run}
                className="min-h-9 text-[13px]"
              >
                <Icon aria-hidden /> {menuLabel}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        items.map((a) => <ActionButton key={a.id} {...a} />)
      )}
      {running?.progress ? (
        <p role="status" className="w-full text-center text-sm text-muted-foreground">
          {running.progress}
        </p>
      ) : null}
    </div>
  );
}
