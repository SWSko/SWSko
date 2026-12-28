/** Do konzoly zapíše, čo sa nenačítalo. Zrušené požiadavky (odchod zo stránky) nie sú chyba. */
export function logError(what: string) {
  return (error: unknown): undefined => {
    if (!(error instanceof DOMException && error.name === "AbortError")) console.warn(what, error);
    return undefined;
  };
}
