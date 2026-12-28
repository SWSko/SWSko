import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import type { HailReport, hailInputSchema } from "./hail";

const BUCKET = "snow-photos";
const PREFIX = "hail/";
const MAX_BYTES = 1_800_000;
const SIGNED_SECONDS = 12 * 3600;

/** Tabuľka zatiaľ nie je vo vygenerovaných typoch databázy. */
async function db(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

function fail(what: string, error: { code?: string; message: string }): never {
  console.error("hail", what, error.message);
  if (error.code === "42P01" || error.code === "PGRST205")
    throw new Error("Databáza ešte nemá tabuľku krúp. Treba spustiť migráciu 0026_hail_reports.");
  throw new Error(what);
}

export async function loadHail(): Promise<HailReport[]> {
  const admin = await db();
  const { data, error } = await admin
    .from("hail_reports")
    .select("id, place, okres, lat, lon, size_cm, observed_on, observed_time, photo, author")
    .order("created_at", { ascending: true })
    .limit(1000);
  if (error) fail("Hlásenia krúp sa nepodarilo načítať.", error);
  const rows = (data ?? []) as (Omit<HailReport, "photoUrl"> & { photo: string | null })[];
  const paths = rows.flatMap((r) => (r.photo ? [`${PREFIX}${r.photo}`] : []));
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: signed, error: signError } = await admin.storage
      .from(BUCKET)
      .createSignedUrls(paths, SIGNED_SECONDS);
    if (signError) console.error("hail photos", signError.message);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  return rows.map(({ photo, ...r }) => ({
    ...r,
    size_cm: Number(r.size_cm),
    photoUrl: photo ? (urls.get(`${PREFIX}${photo}`) ?? null) : null,
  }));
}

export async function saveHail(input: z.output<typeof hailInputSchema>): Promise<void> {
  const admin = await db();
  const { photo: base64, ...row } = input;
  let photo: string | null = null;
  if (base64) {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    if (bytes.length > MAX_BYTES) throw new Error("Fotka je príliš veľká.");
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error("Nepodporovaný formát fotky.");
    photo = `${crypto.randomUUID()}.jpg`;
    const { error } = await admin.storage
      .from(BUCKET)
      .upload(`${PREFIX}${photo}`, bytes, { contentType: "image/jpeg" });
    if (error) fail("Fotku sa nepodarilo nahrať.", error);
  }
  const { error } = await admin.from("hail_reports").insert({ ...row, photo });
  if (error) {
    if (photo) await admin.storage.from(BUCKET).remove([`${PREFIX}${photo}`]);
    fail("Hlásenie sa nepodarilo uložiť.", error);
  }
}

/** Zmaže zadané hlásenia aj s fotkami. */
export async function removeHail(ids: string[]): Promise<number> {
  const admin = await db();
  const { data, error } = await admin.from("hail_reports").delete().in("id", ids).select("photo");
  if (error) fail("Hlásenia sa nepodarilo vymazať.", error);
  const rows = (data ?? []) as { photo: string | null }[];
  const paths = rows.flatMap((r) => (r.photo ? [`${PREFIX}${r.photo}`] : []));
  if (paths.length) {
    const { error: fileError } = await admin.storage.from(BUCKET).remove(paths);
    if (fileError) console.error("hail photos remove", fileError.message);
  }
  return rows.length;
}
