import { useEffect, useState } from "react";
import { BellRingIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/i18n";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import {
  enablePushNotifications,
  getCurrentPushSubscription,
  lastPushError,
  pushSupported,
} from "@/lib/push-subscribe";

const DISMISSED_KEY = "sws.push.prompt.dismissed";
const VISITS_KEY = "sws.push.visits";
const SNOOZE_MS = 30 * 24 * 60 * 60_000; // po zavretí sa mesiac neukazuje

/**
 * Nenápadný pruh v spodnej časti obrazovky s ponukou zapnúť upozornenia.
 * Ukáže sa pri druhej návšteve alebo po ~20 s, ak upozornenia nie sú zapnuté.
 */
export default function PushPrompt() {
  const t = useT();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const navigate = useNavigate();
  // v sekcii Pre deti výzvu na prihlásenie neukazujeme
  const inKids = useLocation({ select: (l) => /^\/deti(\/|$)/.test(l.pathname) });

  // upozornenia sú len pre registrovaných
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setSignedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!pushSupported()) return;
    if (Notification.permission !== "default") return;
    const dismissed = Number(localStorage.getItem(DISMISSED_KEY) ?? 0);
    if (dismissed && Date.now() - dismissed < SNOOZE_MS) return;

    let cancelled = false;
    void getCurrentPushSubscription().then((sub) => {
      if (cancelled || sub) return;
      const visits = Number(localStorage.getItem(VISITS_KEY) ?? 0) + 1;
      localStorage.setItem(VISITS_KEY, String(visits));
      // druhá návšteva hneď, prvá až po ~20 sekundách
      const delay = visits >= 2 ? 1500 : 20_000;
      setTimeout(() => {
        // neprekrývať výzvu „Pridať na plochu“ – ponuka upozornení príde pri ďalšej návšteve
        if (!cancelled && !document.querySelector("[data-install-prompt]")) setVisible(true);
      }, delay);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    setVisible(false);
  }

  async function enable() {
    if (busy) return;
    if (!signedIn) {
      setVisible(false);
      void navigate({ to: "/auth" });
      return;
    }
    setBusy(true);
    try {
      const result = await enablePushNotifications();
      if (result === "on") {
        toast.success(t("pushPrompt.enabled"));
        setVisible(false);
      } else if (result === "denied") {
        toast.error(t("pushPrompt.denied"));
        dismiss();
      } else {
        toast.error(t("pushPrompt.error"), {
          description: lastPushError || undefined,
          duration: 15000,
        });
      }
    } finally {
      setBusy(false);
    }
  }

  if (!visible || inKids) return null;

  return (
    <div className="fixed inset-x-3 bottom-20 sm:bottom-4 z-[1200] mx-auto max-w-lg rounded-xl border border-border bg-card/95 p-3 shadow-xl backdrop-blur">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
          <BellRingIcon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">{t("pushPrompt.title")}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {signedIn ? t("pushPrompt.text") : t("pushPrompt.textAnon")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void enable()}
              disabled={busy}
              className="rounded-md bg-gradient-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-glow transition-transform hover:scale-[1.02] disabled:opacity-60"
            >
              {signedIn ? t("pushPrompt.enable") : t("pushPrompt.login")}
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="rounded-md border border-border bg-card/60 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent"
            >
              {t("pushPrompt.later")}
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t("pushPrompt.later")}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
        >
          <XIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
