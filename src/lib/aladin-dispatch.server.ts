/**
 * Spúšťanie GitHub workflowov ALADIN z nášho plánovača. Plánovaný cron GitHubu
 * tieto workflowy často vynecháva, preto server sám zistí, či ČHMÚ zverejnil
 * nový úplný beh, ktorý ešte nie je v manifeste, a workflow spustí cez API.
 */

const CHMI = "https://opendata.chmi.cz/meteorology/weather/nwp_aladin/Lambert_2.3km";
const REPO = "SWSko/testsws";
const UA = "swsko-aladin-dispatch";
/** Po vypísaní posledného súboru počkáme, aby ČHMÚ dokončil zápis. */
const SETTLE_MIN = 10;
/** Nespúšťať znova, kým nebeží alebo nedávno nebežal ten istý workflow. */
const COOLDOWN_MIN = 30;

const WORKFLOWS = [
  { file: "aladin.yml", manifest: "latest.json" },
  { file: "aladin-upper.yml", manifest: "aladin-upper/latest.json" },
] as const;

const MONTHS: Record<string, number> = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};

export type RunFiles = Map<string, { count: number; newest: number }>;

/** Z výpisu adresára ČHMÚ spočíta súbory a najnovší čas (ms, miestny čas ako UTC) pre každý beh. */
export function parseListing(html: string, into: RunFiles = new Map()): RunFiles {
  const re =
    /href="ALADLAMB4opendata_(\d{10})_[A-Z0-9_]+\.grb\.bz2">[^<]*<\/a>\s+(\d{2})-(\w{3})-(\d{4}) (\d{2}):(\d{2})/g;
  for (const m of html.matchAll(re)) {
    const [, run, d, mon, y, hh, mm] = m;
    const t = Date.UTC(Number(y), MONTHS[mon!] ?? 0, Number(d), Number(hh), Number(mm));
    const cur = into.get(run!) ?? { count: 0, newest: 0 };
    cur.count++;
    cur.newest = Math.max(cur.newest, t);
    into.set(run!, cur);
  }
  return into;
}

/**
 * Najnovší úplný beh: má aspoň toľko súborov ako najúplnejší starší beh
 * a posledný súbor je starší ako SETTLE_MIN. `nowLocal` = teraz v čase výpisu.
 */
export function latestCompleteRun(runs: RunFiles, nowLocal: number): string | null {
  const full = Math.max(0, ...[...runs.values()].map((r) => r.count));
  if (!full) return null;
  for (const run of [...runs.keys()].sort().reverse()) {
    const r = runs.get(run)!;
    if (r.count >= full && nowLocal - r.newest > SETTLE_MIN * 60_000) return run;
  }
  return null;
}

/** Výpis ČHMÚ je v čase Prahy; posun zistíme cez Intl. */
function pragueNow(now = new Date()): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Prague",
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  return Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!);
}

async function chmiLatest(): Promise<string | null> {
  const runs: RunFiles = new Map();
  for (const cyc of ["00", "06", "12", "18"]) {
    const res = await fetch(`${CHMI}/${cyc}/`, { headers: { "User-Agent": UA } });
    if (res.ok) parseListing(await res.text(), runs);
  }
  return latestCompleteRun(runs, pragueNow());
}

async function manifestRun(path: string): Promise<string | null> {
  const base = `${process.env.SUPABASE_URL}/storage/v1/object/public/aladin`;
  const res = await fetch(`${base}/${path}?t=${Date.now()}`, { headers: { "User-Agent": UA } });
  if (!res.ok) return null;
  const m = (await res.json().catch(() => null)) as { run_id?: string } | null;
  return m?.run_id ?? null;
}

function gh(token: string, path: string, init?: RequestInit) {
  return fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": UA,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
  });
}

/** Beží workflow práve teraz, alebo sa spustil pred menej ako COOLDOWN_MIN? */
async function busy(token: string, file: string): Promise<boolean> {
  const res = await gh(token, `${file}/runs?per_page=1`);
  if (!res.ok) throw new Error(`GitHub ${file} runs: ${res.status}`);
  const run = (
    (await res.json()) as { workflow_runs?: Array<{ status: string; created_at: string }> }
  ).workflow_runs?.[0];
  if (!run) return false;
  if (run.status !== "completed") return true;
  return Date.now() - new Date(run.created_at).getTime() < COOLDOWN_MIN * 60_000;
}

export async function dispatchAladin(): Promise<Record<string, unknown>> {
  const token = process.env.GITHUB_DISPATCH_TOKEN;
  if (!token) throw new Error("Chýba tajný kľúč GITHUB_DISPATCH_TOKEN");
  const latest = await chmiLatest();
  if (!latest) return { quiet: true, reason: "chmi-unavailable" };

  const out: Record<string, unknown> = { latest };
  let dispatched = 0;
  for (const wf of WORKFLOWS) {
    const have = await manifestRun(wf.manifest);
    if (have && have >= latest) {
      out[wf.file] = `ok ${have}`;
      continue;
    }
    if (await busy(token, wf.file)) {
      out[wf.file] = `čaká (${have ?? "—"})`;
      continue;
    }
    const res = await gh(token, `${wf.file}/dispatches`, {
      method: "POST",
      body: JSON.stringify({ ref: "main" }),
    });
    if (res.status !== 204) throw new Error(`GitHub ${wf.file} dispatch: ${res.status}`);
    out[wf.file] = `spustený (${have ?? "—"} → ${latest})`;
    dispatched++;
  }
  return dispatched ? out : { ...out, quiet: true };
}
