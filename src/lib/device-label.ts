/**
 * Krátky popis zariadenia z hlavičky User-Agent, napr. „Android · Chrome“.
 * Slúži len na to, aby človek v profile rozoznal svoje zariadenia.
 */
export function deviceLabel(userAgent: string | null | undefined): string | null {
  const ua = (userAgent ?? "").trim();
  if (!ua) return null;

  let os: string | null = null;
  if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPod/i.test(ua)) os = "iPhone";
  else if (/iPad/i.test(ua)) os = "iPad";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/CrOS/i.test(ua)) os = "ChromeOS";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  // poradie je dôležité: Edge, Opera aj Samsung sa hlásia aj ako Chrome a Safari
  let browser: string | null = null;
  if (/Edg(e|A|iOS)?\//.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/.test(ua)) browser = "Opera";
  else if (/SamsungBrowser\//.test(ua)) browser = "Samsung Internet";
  else if (/Firefox\/|FxiOS\//.test(ua)) browser = "Firefox";
  else if (/Chrome\/|CriOS\//.test(ua)) browser = "Chrome";
  else if (/Safari\//.test(ua)) browser = "Safari";

  const parts = [os, browser].filter((p): p is string => !!p);
  return parts.length ? parts.join(" · ") : null;
}

/** Náhradný popis pre staršie odbery bez uloženého zariadenia – podľa push služby. */
export function pushServiceLabel(endpoint: string): string {
  let host = "";
  try {
    host = new URL(endpoint).hostname;
  } catch {
    return "Neznáme zariadenie";
  }
  if (host.endsWith("googleapis.com")) return "Neznáme zariadenie (Chrome alebo Android)";
  if (host.endsWith("mozilla.com")) return "Neznáme zariadenie (Firefox)";
  if (host.endsWith("apple.com")) return "Neznáme zariadenie (Safari alebo iPhone)";
  if (host.endsWith("windows.com")) return "Neznáme zariadenie (Edge)";
  return "Neznáme zariadenie";
}
