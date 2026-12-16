import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BellRing, X } from "lucide-react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { getProfile } from "@/lib/profiles.functions";
import { getCurrentPushSubscription, pushSupported } from "@/lib/push-subscribe";

/** Po zatvorení sa pripomienka znova ukáže až o 14 dní. */
const DISMISS_KEY = "sws-setup-reminder";
const DISMISS_MS = 14 * 24 * 3600_000;

function dismissedRecently(): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
    return Date.now() - at < DISMISS_MS;
  } catch {
    return false;
  }
}

/**
 * Pripomienka pre prihlásených, ktorí nemajú okres alebo upozornenia v tomto zariadení:
 * bez nich im nechodia upozornenia na búrky, vietor ani hlásenia z okolia.
 */
export default function SetupReminder() {
  const { isAuthed, loading } = useCurrentUser();
  const fetchProfile = useServerFn(getProfile);
  const { data: profile, isFetched } = useQuery({
    queryKey: ["profile"],
    queryFn: () => fetchProfile(),
    enabled: isAuthed,
    staleTime: 60_000,
  });
  const [push, setPush] = useState<"on" | "off" | "unknown">("unknown");
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    setHidden(dismissedRecently());
    if (!pushSupported()) {
      setPush("on"); // bez podpory nemá zmysel pripomínať
      return;
    }
    if (Notification.permission === "denied") {
      setPush("on"); // zablokované v prehliadači – tlačidlo by nič nezmenilo
      return;
    }
    void getCurrentPushSubscription().then((sub) => setPush(sub ? "on" : "off"));
  }, []);

  if (loading || !isAuthed || !isFetched || hidden || push === "unknown") return null;
  const p = profile as { home_okres?: string | null } | undefined;
  const noOkres = !p?.home_okres;
  const noPush = push === "off";
  if (!noOkres && !noPush) return null;

  const what =
    noOkres && noPush
      ? "Vyber si okres a zapni upozornenia"
      : noOkres
        ? "Vyber si svoj okres"
        : "Zapni si upozornenia v tomto zariadení";

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6">
      <div className="flex items-start gap-3 rounded-xl border border-primary/40 bg-primary/10 p-3 sm:items-center">
        <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-primary sm:mt-0" />
        <p className="flex-1 text-sm">
          <span className="font-semibold">{what}</span> – potom ti budú chodiť upozornenia na búrky,
          silný vietor a hlásenia z tvojho okolia.
        </p>
        <Link
          to="/vitaj"
          className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
        >
          Nastaviť
        </Link>
        <button
          type="button"
          aria-label="Zavrieť pripomienku"
          onClick={() => {
            try {
              localStorage.setItem(DISMISS_KEY, String(Date.now()));
            } catch {
              /* súkromný režim */
            }
            setHidden(true);
          }}
          className="shrink-0 rounded p-1 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
