import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";

const KEY = "sws-cookie-consent-v1";

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(KEY)) setVisible(true);
    } catch {
      /* ignore */
    }
  }, []);

  function accept() {
    try {
      localStorage.setItem(KEY, "accepted");
    } catch {
      /* ignore */
    }
    setVisible(false);
  }
  function reject() {
    try {
      localStorage.setItem(KEY, "rejected");
    } catch {
      /* ignore */
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="fixed bottom-20 sm:bottom-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 rounded-xl border border-border bg-card/95 p-4 shadow-elegant backdrop-blur">
      <p className="text-sm text-foreground">
        Používame nevyhnutné súbory cookies pre fungovanie stránky. Prečítajte si{" "}
        <Link to="/cookies" className="text-primary hover:underline">
          zásady používania cookies
        </Link>{" "}
        a{" "}
        <Link to="/gdpr" className="text-primary hover:underline">
          ochranu súkromia
        </Link>
        .
      </p>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button
          onClick={reject}
          className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          Odmietnuť
        </button>
        <button
          onClick={accept}
          className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Prijať
        </button>
      </div>
    </div>
  );
}
