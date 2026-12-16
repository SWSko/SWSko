import { useEffect, useState } from "react";
import { BellOff, BellRing, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  enablePushNotifications,
  getCurrentPushSubscription,
  lastPushError,
  pushSupported,
} from "@/lib/push-subscribe";

type State = "loading" | "on" | "off" | "denied" | "unsupported";

/** Stav upozornení v tomto prehliadači a tlačidlo na ich zapnutie. */
export default function PushStatus({ onEnabled }: { onEnabled?: () => void }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);

  const check = async () => {
    if (!pushSupported()) return setState("unsupported");
    if (typeof Notification !== "undefined" && Notification.permission === "denied")
      return setState("denied");
    setState((await getCurrentPushSubscription()) ? "on" : "off");
  };

  useEffect(() => {
    void check();
  }, []);

  const enable = async () => {
    setBusy(true);
    try {
      const r = await enablePushNotifications();
      if (r === "on") {
        toast.success("Upozornenia sú v tomto zariadení zapnuté.");
        onEnabled?.();
      } else if (r === "denied")
        toast.error("Prehliadač upozornenia zablokoval. Povoľ ich v nastaveniach stránky.");
      else
        toast.error("Upozornenia sa nepodarilo zapnúť.", {
          description: lastPushError || undefined,
          duration: 15000,
        });
    } finally {
      setBusy(false);
      void check();
    }
  };

  const box = "flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm";
  if (state === "loading") return null;
  if (state === "on")
    return (
      <div className={`${box} border-green-600/40 bg-green-600/10`}>
        <span className="flex items-center gap-2">
          <BellRing className="h-4 w-4 text-green-500" /> V tomto zariadení sú upozornenia zapnuté.
        </span>
      </div>
    );
  if (state === "unsupported")
    return (
      <div className={`${box} border-border bg-muted/40`}>
        <span className="flex items-center gap-2">
          <BellOff className="h-4 w-4" /> Tento prehliadač upozornenia nepodporuje. Na iPhone pridaj
          web na plochu (Zdieľať → Pridať na plochu).
        </span>
      </div>
    );
  if (state === "denied")
    return (
      <div className={`${box} border-destructive/50 bg-destructive/10`}>
        <span className="flex items-center gap-2">
          <BellOff className="h-4 w-4 text-destructive" /> Upozornenia sú v prehliadači zablokované.
          Povoľ ich v nastaveniach stránky (ikona zámku pri adrese).
        </span>
      </div>
    );
  return (
    <div className={`${box} border-orange-500/50 bg-orange-500/10`}>
      <span className="flex items-center gap-2">
        <BellOff className="h-4 w-4 text-orange-400" /> V tomto zariadení upozornenia nedostávaš –
        nastavenia nižšie sa neprejavia.
      </span>
      <Button type="button" size="sm" onClick={() => void enable()} disabled={busy}>
        {busy ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <BellRing className="mr-2 h-4 w-4" />
        )}
        Zapnúť upozornenia
      </Button>
    </div>
  );
}
