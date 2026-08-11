import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw, Sparkles, X } from "lucide-react";
import { APP_VERSION, CHANGELOG, type ChangelogEntry } from "@/lib/changelog";

const POLL_MS = 5 * 60_000;
const SEEN_KEY = "sws-seen-version";

/** Zoznam hashovaných JS assetov v aktuálne načítanej stránke. */
function currentAssets(): string[] {
  return Array.from(document.querySelectorAll<HTMLScriptElement>("script[src]"))
    .map((s) => s.getAttribute("src") ?? "")
    .filter((s) => /\/assets\/.+\.js/.test(s))
    .map((s) => s.split("?")[0]!)
    .sort();
}

/** Zoznam hashovaných JS assetov v čerstvo stiahnutom HTML zo servera. */
async function serverAssets(): Promise<string[]> {
  const res = await fetch(`/?_v=${Date.now().toString(36)}`, {
    cache: "no-store",
    headers: { accept: "text/html" },
  });
  if (!res.ok) return [];
  const html = await res.text();
  const found = html.match(/\/assets\/[^"'\s]+?\.js/g) ?? [];
  return Array.from(new Set(found)).sort();
}

async function hardReload() {
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    /* ignore */
  }
  const url = new URL(window.location.href);
  url.searchParams.set("_v", Date.now().toString(36));
  window.location.replace(url.toString());
}

export function UpdateChecker() {
  const [latest, setLatest] = useState<{ version: string; changelog: ChangelogEntry[] } | null>(
    null,
  );
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const checking = useRef(false);

  const check = useCallback(async () => {
    if (checking.current) return;
    checking.current = true;
    try {
      // 1) porovnanie nasadených assetov – funguje pri každom nasadení automaticky
      const mine = currentAssets();
      if (mine.length > 0) {
        const theirs = await serverAssets();
        if (theirs.length > 0 && theirs.some((a) => !mine.includes(a))) {
          const res = await fetch("/api/public/version", { cache: "no-store" });
          const data = res.ok
            ? ((await res.json()) as { version: string; changelog: ChangelogEntry[] })
            : { version: APP_VERSION, changelog: CHANGELOG };
          setLatest(data);
          setDismissed(false);
          return;
        }
      }
      // 2) záložné porovnanie čísla verzie
      const res = await fetch("/api/public/version", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { version: string; changelog: ChangelogEntry[] };
      if (data.version && data.version !== APP_VERSION) {
        setLatest(data);
        setDismissed(false);
      }
    } catch {
      /* offline – skúsime nabudúce */
    } finally {
      checking.current = false;
    }
  }, []);

  useEffect(() => {
    check();
    const id = window.setInterval(check, POLL_MS);
    const onFocus = () => check();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [check]);

  if (!latest || dismissed) return null;

  const entry = latest.changelog?.[0] ?? CHANGELOG[0];

  return (
    <div className="fixed inset-x-0 bottom-0 z-[1000] p-3 sm:bottom-4 sm:left-auto sm:right-4 sm:w-[380px] sm:p-0">
      <div className="rounded-xl border border-primary/40 bg-card/95 p-4 shadow-glow backdrop-blur">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">
              K dispozícii je nová verzia stránky
            </p>
            {entry && (
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {entry.items.slice(0, 4).map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  hardReload();
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition-transform hover:scale-[1.02] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
                Aktualizovať teraz
              </button>
              <button
                type="button"
                onClick={() => setDismissed(true)}
                className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                Neskôr
              </button>
            </div>
          </div>
          <button
            type="button"
            aria-label="Zavrieť"
            onClick={() => setDismissed(true)}
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Tlačidlo v hlavičke – vynúti načítanie najnovšej verzie. */
export function WhatsNewDialog() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const seen = window.localStorage.getItem(SEEN_KEY);
      if (seen !== APP_VERSION) {
        if (seen) setOpen(true);
        window.localStorage.setItem(SEEN_KEY, APP_VERSION);
      }
    } catch {
      /* localStorage nedostupné */
    }
  }, []);

  if (!open) return null;
  const entry = CHANGELOG[0];

  return (
    <div className="fixed inset-0 z-[3000] flex items-center justify-center bg-background/80 p-4 backdrop-blur">
      <div className="w-full max-w-md rounded-2xl border border-primary/40 bg-card p-5 shadow-glow">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-foreground">Čo je nové</h2>
            <p className="text-xs text-muted-foreground">
              Verzia {APP_VERSION}
              {entry ? ` · ${entry.date}` : ""}
            </p>
            {entry && (
              <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                {entry.items.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-gradient-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              Rozumiem
            </button>
          </div>
          <button
            type="button"
            aria-label="Zavrieť"
            onClick={() => setOpen(false)}
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Tlačidlo v hlavičke – vynúti načítanie najnovšej verzie. */
export function ForceRefreshButton({ className = "" }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      title="Aktualizovať stránku (načíta najnovšiu verziu)"
      aria-label="Aktualizovať stránku"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        hardReload();
      }}
      className={`inline-flex items-center justify-center rounded-lg border border-border p-2 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60 ${className}`}
    >
      <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
    </button>
  );
}