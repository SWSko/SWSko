import { useEffect, useState } from "react";
import { Share, SmartphoneIcon, SquarePlus, XIcon } from "lucide-react";

const DISMISSED_KEY = "sws.install.dismissed";
const SNOOZE_MS = 60 * 24 * 60 * 60_000; // po zavretí sa dva mesiace neukazuje
const DELAY_MS = 8_000;

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

/**
 * Výzva „Pridať na plochu“ pre mobil: na Androide systémová inštalácia
 * (beforeinstallprompt), na iPhone krátky návod cez Zdieľať.
 */
export default function InstallPrompt() {
  const [mode, setMode] = useState<"android" | "ios" | null>(null);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (isStandalone()) return;
    if (!window.matchMedia("(pointer: coarse)").matches || window.innerWidth >= 1024) return;
    const dismissed = Number(localStorage.getItem(DISMISSED_KEY) ?? 0);
    if (dismissed && Date.now() - dismissed < SNOOZE_MS) return;

    let timer = 0;
    const show = (m: "android" | "ios") => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setMode(m), DELAY_MS);
    };
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      show("android");
    };
    const onInstalled = () => setMode(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if (isIos()) show("ios");
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    setMode(null);
  }

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice.catch(() => null);
    setDeferred(null);
    if (choice?.outcome === "accepted") setMode(null);
    else dismiss();
  }

  if (!mode) return null;

  return (
    <div
      data-install-prompt
      className="fixed inset-x-3 bottom-20 z-[1200] mx-auto max-w-lg rounded-xl border border-border bg-card/95 p-3 shadow-xl backdrop-blur"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
          <SmartphoneIcon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">Pridaj si SWS na plochu</p>
          {mode === "ios" ? (
            <p className="mt-0.5 text-xs text-muted-foreground">
              Ťukni na <Share className="inline h-3.5 w-3.5 align-[-2px]" /> <b>Zdieľať</b> dole v
              Safari a vyber <SquarePlus className="inline h-3.5 w-3.5 align-[-2px]" />{" "}
              <b>Pridať na plochu</b>. Radar a predpoveď otvoríš jedným ťuknutím.
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-muted-foreground">
              Radar, predpoveď a upozornenia otvoríš jedným ťuknutím ako aplikáciu.
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            {mode === "android" && deferred ? (
              <button
                type="button"
                onClick={() => void install()}
                className="rounded-md bg-gradient-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-glow"
              >
                Pridať na plochu
              </button>
            ) : null}
            <button
              type="button"
              onClick={dismiss}
              className="rounded-md border border-border bg-card/60 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent"
            >
              {mode === "ios" ? "Rozumiem" : "Teraz nie"}
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Zavrieť"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
        >
          <XIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
