/**
 * Hotové PNG snímky radaru SHMÚ v úložisku Supabase (verejný bucket „radar“).
 * Snímok s daným časom sa nikdy nemení: prvý návštevník ho nechá nakresliť a uložiť,
 * ďalší ho dostanú presmerovaním priamo z úložiska bez sťahovania a kreslenia na serveri.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const BUCKET = "radar";
/** koľko dní snímkov nechať v úložisku */
const KEEP_DAYS = 2;

const known = new Set<string>();
let bucketReady = false;
let lastPurge = 0;

/** `20261212/T_PABV23_C_LZIB_20261212101000.hdf` → `shmu/20261212/T_PABV23_C_LZIB_20261212101000_c2.png`
 * „c2“ = verzia farieb: pri zmene stupnice ju zvýš (aj `c=` v adresách snímok), inak ostanú staré. */
export const radarKey = (file: string) => `shmu/${file.replace(/\.hdf$/, "_c2.png")}`;

export const radarPublicUrl = (key: string) =>
  `${process.env.SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${key}`;

function remember(key: string) {
  known.add(key);
  if (known.size > 600) known.delete(known.values().next().value!);
}

/** Je snímok už v úložisku? (pamäť servera, inak HEAD na verejnú adresu) */
export async function isStored(key: string): Promise<boolean> {
  if (known.has(key)) return true;
  const res = await fetch(radarPublicUrl(key), {
    method: "HEAD",
    signal: AbortSignal.timeout(3000),
  }).catch(() => null);
  if (res?.ok) {
    remember(key);
    return true;
  }
  return false;
}

async function admin(): Promise<SupabaseClient<Database>> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // nečakáme na Promise inej požiadavky: tá mohla medzitým zaniknúť
  if (!bucketReady) {
    await supabaseAdmin.storage.createBucket(BUCKET, { public: true }).catch(() => undefined); // už existuje
    bucketReady = true;
  }
  return supabaseAdmin;
}

export const storeRadarPng = (key: string, png: Uint8Array) =>
  storeRadarFile(key, png, "image/png");

export async function storeRadarFile(
  key: string,
  data: Uint8Array,
  contentType: string,
): Promise<void> {
  const db = await admin();
  const { error } = await db.storage.from(BUCKET).upload(key, data, {
    contentType,
    cacheControl: "31536000",
    upsert: true,
  });
  if (error) throw new Error(error.message);
  remember(key);
  await purgeOld(db).catch(() => {});
}

const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10).replace(/-/g, "");

/** Najviac raz za hodinu zmaže priečinky dní staršie ako KEEP_DAYS. */
async function purgeOld(db: SupabaseClient<Database>) {
  if (Date.now() - lastPurge < 3_600_000) return;
  lastPurge = Date.now();
  const cutoff = ymd(Date.now() - KEEP_DAYS * 86_400_000);
  // shmu = snímky radaru, qpe = hodinové úhrny zrážok
  for (const folder of ["shmu", "qpe"]) {
    const { data: days } = await db.storage.from(BUCKET).list(folder, { limit: 100 });
    for (const d of days ?? []) {
      if (!/^\d{8}$/.test(d.name) || d.name >= cutoff) continue;
      const path = `${folder}/${d.name}`;
      const { data: files } = await db.storage.from(BUCKET).list(path, { limit: 1000 });
      const paths = (files ?? []).map((f) => `${path}/${f.name}`);
      for (let i = 0; i < paths.length; i += 100)
        await db.storage.from(BUCKET).remove(paths.slice(i, i + 100));
    }
  }
}
