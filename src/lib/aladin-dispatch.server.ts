/**
 * Spúšťanie GitHub workflowov ALADIN z nášho plánovača. Plánovaný cron GitHubu
 * tieto workflowy často vynecháva, preto server sám zistí, či ČHMÚ zverejnil
 * nový úplný beh, ktorý ešte nie je v manifeste, a workflow spustí cez API.
 */

const CHMI = "https://opendata.chmi.cz/meteorology/weather/nwp_aladin/Lambert_2.3km";
const REPO = "SWSko/SWSko";
const UA = "swsko-aladin-dispatch";
/** Po vypísaní posledného súboru počkáme, aby ČHMÚ dokončil zápis. */
const SETTLE_MIN = 10;
/** Nespúšťať znova, kým nebeží alebo nedávno nebežal ten istý workflow. */
const COOLDOWN_MIN = 30;
/** Spätné doplnenie predpovedí na vyhodnotenie: pokus najviac raz za 3 hodiny. */
const BACKFILL_COOLDOWN_MIN = 180;

const DWD = "https://opendata.dwd.de/weather/nwp/v1/m";
const MAIN = ["00", "06", "12", "18"];
const EVERY_3H = ["00", "03", "06", "09", "12", "15", "18", "21"];
const HOURLY = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0"));

/** Modely DWD: ktoré polia musia mať posledný krok, aby bol beh úplný. */
type DwdSpec = { model: string; cycles: string[]; last: number; checks: string[]; member?: number };
const DWD_SPECS = {
  "icon-eu": {
    model: "icon-eu",
    cycles: MAIN,
    last: 120,
    checks: ["T_2M", "TOT_PREC", "FI/lvt1/100/lv1/20000"],
  },
  "icon-d2": { model: "icon-d2", cycles: EVERY_3H, last: 48, checks: ["T_2M", "DBZ_CMAX"] },
  "icon-d2-ruc": { model: "icon-d2-ruc", cycles: HOURLY, last: 27, checks: ["T_2M", "TOT_PREC"] },
  "icon-eu-eps": {
    model: "icon-eu-eps",
    cycles: ["00", "12"],
    last: 120,
    checks: ["TOT_PREC", "VMAX_10M"],
    member: 40,
  },
  icon: { model: "icon", cycles: ["00", "12"], last: 180, checks: ["T_2M", "TOT_PREC"] },
  aicon: { model: "aicon", cycles: MAIN, last: 120, checks: ["T_2M", "TOT_PREC"] },
  "icon-art-eu": { model: "icon-art-eu", cycles: MAIN, last: 120, checks: ["TAOD_DUST"] },
} satisfies Record<string, DwdSpec>;
type DwdId = keyof typeof DWD_SPECS;

const WORKFLOWS: Array<{ file: string; manifest: string; source: "chmi" | "ecmwf" | DwdId }> = [
  { file: "aladin.yml", manifest: "latest.json", source: "chmi" },
  { file: "aladin-upper.yml", manifest: "aladin-upper/latest.json", source: "chmi" },
  { file: "icon-eu.yml", manifest: "icon-eu/latest.json", source: "icon-eu" },
  { file: "icon-eu-upper.yml", manifest: "icon-eu-upper/latest.json", source: "icon-eu" },
  { file: "icon-d2.yml", manifest: "icon-d2/latest.json", source: "icon-d2" },
  { file: "icon-d2-ruc.yml", manifest: "icon-d2-ruc/latest.json", source: "icon-d2-ruc" },
  { file: "icon-eu-eps.yml", manifest: "icon-eu-eps/latest.json", source: "icon-eu-eps" },
  { file: "icon-global.yml", manifest: "icon/latest.json", source: "icon" },
  { file: "icon-upper.yml", manifest: "icon-upper/latest.json", source: "icon" },
  { file: "ecmwf-upper.yml", manifest: "ecmwf-upper/latest.json", source: "ecmwf" },
  { file: "aicon.yml", manifest: "aicon/latest.json", source: "aicon" },
  { file: "icon-art-eu.yml", manifest: "icon-art-eu/latest.json", source: "icon-art-eu" },
];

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

/** Behy modelu (predvolene hlavné 00/06/12/18 UTC) z výpisu DWD, od najnovšieho. */
export function parseDwdRuns(html: string, cycles: string[] = MAIN): string[] {
  const runs = [...html.matchAll(/href="(\d{4})-(\d{2})-(\d{2})T(\d{2})%3A00\/"/g)]
    .filter((m) => cycles.includes(m[4]!))
    .map((m) => `${m[1]}${m[2]}${m[3]}${m[4]}`);
  return [...new Set(runs)].sort().reverse();
}

/** Najnovší beh modelu DWD, ktorý má posledný krok pri všetkých kontrolovaných poliach. */
async function dwdLatest(spec: DwdSpec): Promise<string | null> {
  const get = async (url: string) => {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    return res.ok ? res.text() : "";
  };
  const base = `${DWD}/${spec.model}/p`;
  const mem = spec.member ? `e/${String(spec.member).padStart(2, "0")}/` : "";
  const last = `href="PT${String(spec.last).padStart(3, "0")}H00M.grib2"`;
  const runs = parseDwdRuns(await get(`${base}/${spec.checks[0]}/r/`), spec.cycles).slice(0, 3);
  for (const run of runs) {
    const dir = `${run.slice(0, 4)}-${run.slice(4, 6)}-${run.slice(6, 8)}T${run.slice(8)}%3A00`;
    const checks = await Promise.all(spec.checks.map((f) => get(`${base}/${f}/r/${dir}/${mem}s/`)));
    if (checks.every((html) => html.includes(last))) return run;
  }
  return null;
}

/** ECMWF IFS open data: posledný krok, ktorý spracúvame (scripts/ecmwf/ifs_upper.py). */
const ECMWF_LAST = 180;

/** Najnovší beh IFS 00/12 UTC, ktorý má už index posledného kroku. */
export async function ecmwfLatest(now = new Date()): Promise<string | null> {
  for (let back = 0; back < 48; back += 12) {
    const t = new Date(now.getTime() - back * 3_600_000);
    const day = t.toISOString().slice(0, 10).replaceAll("-", "");
    const hh = t.getUTCHours() >= 12 ? "12" : "00";
    const url = `https://data.ecmwf.int/forecasts/${day}/${hh}z/ifs/0p25/oper/${day}${hh}0000-${ECMWF_LAST}h-oper-fc.index`;
    const res = await fetch(url, { method: "HEAD", headers: { "User-Agent": UA } }).catch(
      () => null,
    );
    if (res?.ok) return `${day}${hh}`;
  }
  return null;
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

/** Beží workflow práve teraz, alebo sa spustil pred menej ako `cooldownMin`? */
async function busy(token: string, file: string, cooldownMin = COOLDOWN_MIN): Promise<boolean> {
  const res = await gh(token, `${file}/runs?per_page=1`);
  if (!res.ok) throw new Error(`GitHub ${file} runs: ${res.status}`);
  const run = (
    (await res.json()) as { workflow_runs?: Array<{ status: string; created_at: string }> }
  ).workflow_runs?.[0];
  if (!run) return false;
  if (run.status !== "completed") return true;
  return Date.now() - new Date(run.created_at).getTime() < cooldownMin * 60_000;
}

/**
 * Vyhodnotenie predpovedí: v 23. hodine miestneho času spustí forecast-eval.yml,
 * kým nie je uložená predpoveď modelov Open-Meteo na zajtrajšok (cron GitHubu behy vynecháva).
 * Mimo 23. hodiny ho spustí, keď niektorému modelu chýba včerajšok – workflow ho doplní
 * z Previous Runs, aby vyhodnotenie nečakalo do ďalšieho večera.
 */
export async function dispatchForecastEval(
  token: string,
  now = new Date(),
): Promise<string | null> {
  const { bratislavaDay, bratislavaHour } = await import("@/lib/forecast-eval");
  const evening = bratislavaHour(now) === 23;
  const target = bratislavaDay(now, evening ? 1 : -1);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { missingOpenMeteo } = await import("@/lib/forecast-eval.server");
  if (!(await missingOpenMeteo(supabaseAdmin, target)).length)
    return evening ? `ok ${target}` : null;
  if (await busy(token, "forecast-eval.yml", evening ? COOLDOWN_MIN : BACKFILL_COOLDOWN_MIN))
    return `čaká (${target})`;
  const res = await gh(token, "forecast-eval.yml/dispatches", {
    method: "POST",
    body: JSON.stringify({ ref: "main", inputs: evening ? { target } : {} }),
  });
  if (res.status !== 204) throw new Error(`GitHub forecast-eval.yml dispatch: ${res.status}`);
  return `spustený (${target})`;
}

/**
 * AI článok: dopoludnia (8.–11. hodina, keď sú hotové nočné behy) spustí ai-article.yml,
 * ak od posledného uplynuli tri dni. Po chybe skúša znova najskôr o 3 hodiny.
 */
export async function dispatchAiArticle(token: string, now = new Date()): Promise<string | null> {
  const { bratislavaHour } = await import("@/lib/forecast-eval");
  const hour = bratislavaHour(now);
  if (hour < 8 || hour > 11) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { aiArticleDue } = await import("@/lib/ai-article.server");
  if (!(await aiArticleDue(supabaseAdmin, now))) return null;
  if (await busy(token, "ai-article.yml", BACKFILL_COOLDOWN_MIN)) return "čaká";
  const res = await gh(token, "ai-article.yml/dispatches", {
    method: "POST",
    body: JSON.stringify({ ref: "main" }),
  });
  if (res.status !== 204) throw new Error(`GitHub ai-article.yml dispatch: ${res.status}`);
  return "spustený";
}

export async function dispatchAladin(): Promise<Record<string, unknown>> {
  const token = process.env.GITHUB_DISPATCH_TOKEN;
  if (!token) throw new Error("Chýba tajný kľúč GITHUB_DISPATCH_TOKEN");
  const evalState = await dispatchForecastEval(token).catch((e: unknown) =>
    e instanceof Error ? `chyba: ${e.message}` : "chyba",
  );
  const articleState = await dispatchAiArticle(token).catch((e: unknown) =>
    e instanceof Error ? `chyba: ${e.message}` : "chyba",
  );
  const evalOut = {
    ...(evalState ? { "forecast-eval.yml": evalState } : {}),
    ...(articleState ? { "ai-article.yml": articleState } : {}),
  };
  const evalDispatched = [evalState, articleState].some((s) => s?.startsWith("spustený"));
  const ids = Object.keys(DWD_SPECS) as DwdId[];
  const [chmi, ecmwf, ...dwdRuns] = await Promise.all([
    chmiLatest(),
    ecmwfLatest().catch(() => null),
    ...ids.map((id) => dwdLatest(DWD_SPECS[id]).catch(() => null)),
  ]);
  const dwd = Object.fromEntries(ids.map((id, i) => [id, dwdRuns[i] ?? null])) as Record<
    DwdId,
    string | null
  >;
  if (!chmi && !ecmwf && !Object.values(dwd).some(Boolean))
    return { ...evalOut, quiet: !evalDispatched, reason: "sources-unavailable" };

  const out: Record<string, unknown> = { latest: chmi, iconLatest: dwd["icon-eu"], ...evalOut };
  let dispatched = evalDispatched ? 1 : 0;
  for (const wf of WORKFLOWS) {
    const latest = wf.source === "chmi" ? chmi : wf.source === "ecmwf" ? ecmwf : dwd[wf.source];
    if (!latest) {
      out[wf.file] = "zdroj nedostupný";
      continue;
    }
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
