import { lazy, type ComponentType } from "react";

const RELOAD_KEY = "sws-chunk-reload";

/** Lazy import odolný voči zastaraným chunkom po nasadení novej verzie. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyRetry<T extends ComponentType<any>>(factory: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      const mod = await factory();
      sessionStorage.removeItem(RELOAD_KEY);
      return mod;
    } catch (error) {
      // Nový build zmenil názvy súborov — jednorazovo obnovíme stránku.
      if (typeof window !== "undefined" && !sessionStorage.getItem(RELOAD_KEY)) {
        sessionStorage.setItem(RELOAD_KEY, "1");
        window.location.reload();
        await new Promise(() => undefined);
      }
      throw error;
    }
  });
}
