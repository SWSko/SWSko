/** Strážca dát: čo by sa malo obnovovať a po akom čase je ticho podozrivé. */

export type HealthInput = {
  /** čas posledného údaja podľa zdroja; null = nič, undefined = nedalo sa zistiť */
  latest: Partial<Record<HealthSource, string | null>>;
  /** úlohy, ktoré nebežia alebo naposledy zlyhali */
  jobs: Array<{ job: string; stale: boolean; failed: boolean }>;
};

export type HealthSource =
  "stanice" | "cz" | "at" | "pl" | "hu" | "dennyZaznam" | "rekordy" | "extremy";

const RULES: Record<HealthSource, { label: string; maxHours: number }> = {
  stanice: { label: "Merania staníc SHMÚ", maxHours: 1.5 },
  cz: { label: "Merania staníc v Česku", maxHours: 5 },
  at: { label: "Merania staníc v Rakúsku", maxHours: 5 },
  pl: { label: "Merania staníc v Poľsku", maxHours: 5 },
  hu: { label: "Merania staníc v Maďarsku", maxHours: 5 },
  dennyZaznam: { label: "Denný záznam staníc", maxHours: 2 },
  rekordy: { label: "Rekordy staníc", maxHours: 30 },
  // hodnota je začiatok posledného hotového dňa, nový deň pribudne po polnoci
  extremy: { label: "Denné extrémy staníc", maxHours: 60 },
};

export type HealthIssue = { key: string; text: string };

export function findIssues({ latest, jobs }: HealthInput, now = Date.now()): HealthIssue[] {
  const issues: HealthIssue[] = [];
  for (const key of Object.keys(RULES) as HealthSource[]) {
    const at = latest[key];
    if (at === undefined) continue;
    const { label, maxHours } = RULES[key];
    const hours = at === null ? Infinity : (now - Date.parse(at)) / 3_600_000;
    if (hours <= maxHours) continue;
    issues.push({
      key,
      text: `${label}: ${at === null ? "žiadne údaje" : `bez nových údajov ${Math.floor(hours)} h`}`,
    });
  }
  for (const j of jobs) {
    if (j.stale) issues.push({ key: `job:${j.job}`, text: `Úloha ${j.job} nebeží` });
    else if (j.failed)
      issues.push({ key: `job:${j.job}`, text: `Úloha ${j.job} naposledy zlyhala` });
  }
  return issues;
}

export type HealthState = {
  /** otvorené problémy: text, odkedy a kedy sa naposledy poslalo upozornenie */
  open: Record<string, { text: string; since: string; notified?: string }>;
  /** kedy sa naposledy upozornilo na problém, ktorý medzitým zmizol; aby sa po návrate neopakoval */
  recent?: Record<string, string>;
};

const REMIND_MS = 24 * 3_600_000;

/**
 * Nový stav a problémy, na ktoré treba teraz upozorniť. Upozorní sa až pri druhej kontrole po sebe,
 * aby krátky výpadok neobťažoval, a potom najviac raz za deň. V noci sa čaká do rána.
 */
export function nextState(
  prev: HealthState | null,
  issues: HealthIssue[],
  hour: number,
  now = Date.now(),
): { state: HealthState; notify: string[] } {
  const at = new Date(now).toISOString();
  const open: HealthState["open"] = {};
  const notify: string[] = [];
  const recent: Record<string, string> = {};
  for (const [key, sent] of [
    ...Object.entries(prev?.recent ?? {}),
    ...Object.entries(prev?.open ?? {}).map(([k, o]) => [k, o.notified] as const),
  ])
    if (sent && now - Date.parse(sent) < REMIND_MS) recent[key] = sent;
  for (const { key, text } of issues) {
    const old = prev?.open[key];
    open[key] = { text, since: old?.since ?? at };
    const sent = recent[key];
    delete recent[key];
    if (sent) open[key].notified = sent;
    if (old && !sent && hour >= 7 && hour < 22) {
      open[key].notified = at;
      notify.push(text);
    }
  }
  return { state: { open, recent }, notify };
}
