// Doplnenie výškových máp do konceptu AI článku (kreslí ich prehliadač admina).
import { supabase } from "@/integrations/supabase/client";
import { mapSlots, replaceSlots, slotCaption, slotLine, type MapSlot } from "@/lib/ai-article";
import { frameAt } from "@/lib/ai-article-data";
import { compressImage } from "@/lib/image-compress";
import { fetchUpperFrame, fetchUpperMeta } from "@/lib/upper-data";
import { renderUpperImage } from "@/lib/upper-export";
import { frameIsolines, geoLines } from "@/lib/upper-render";
import type { UpperMeta } from "@/lib/upper-temp";

const VIEW = { w: -13, e: 38, n: 69, s: 36 };
type Geo = Parameters<typeof geoLines>[0];

async function loadGeo() {
  const get = async (url: string) => (await fetch(url)).json() as Promise<Geo>;
  const [borders, districts, { outlineOf }] = await Promise.all([
    get("/data/europe-borders.geojson?v=2"),
    get("/data/sk-districts.geojson"),
    import("@/lib/geo-outline"),
  ]);
  return {
    borders: geoLines(borders),
    sk: geoLines(outlineOf(districts as Parameters<typeof outlineOf>[0]) as Geo),
  };
}

/** Nakreslí mapu; null, ak už posledný beh daný čas neobsahuje. */
async function renderSlot(
  slot: MapSlot,
  meta: UpperMeta,
  geo: Awaited<ReturnType<typeof loadGeo>>,
): Promise<Blob | null> {
  const index = meta.base ? frameAt(meta, `${slot.date}T12`) : -1;
  if (index < 0) return null;
  const frame = await fetchUpperFrame(meta, slot.level, index);
  const fill = slot.level === 500 ? "gph" : "temp";
  const lines = frameIsolines(meta.grid, frame, { msl: true, gph: false, temp: false }, fill);
  const image = await renderUpperImage(
    { meta, frame, index, level: slot.level, fill, lines, view: VIEW, ...geo },
    "fb",
  );
  return image.blob;
}

async function upload(blob: Blob, slot: MapSlot): Promise<string> {
  const file = await compressImage(
    new File([blob], `vyskova-mapa-${slot.level}.png`, { type: "image/png" }),
  );
  const path = `ai-clanky/${crypto.randomUUID()}.${file.name.split(".").pop()}`;
  const store = supabase.storage.from("forecast-images");
  const { error } = await store.upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  const signed = await store.createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
  if (signed.error) throw signed.error;
  return signed.data.signedUrl;
}

export type FilledMaps = { apply: (content: string) => string; cover: string | null };

/** Nakreslí a nahrá všetky mapy článku. `apply` ich vloží aj do medzitým upraveného textu. */
export async function fillArticleMaps(content: string): Promise<FilledMaps> {
  const slots = mapSlots(content);
  const [meta, geo] = await Promise.all([fetchUpperMeta("icon"), loadGeo()]);
  if (!meta) throw new Error("Výškové mapy teraz nie sú dostupné.");
  const urls = new Map<string, string>();
  let cover: string | null = null;
  await Promise.all(
    slots.map(async (slot) => {
      const blob = await renderSlot(slot, meta, geo);
      const url = blob ? await upload(blob, slot) : null;
      if (slot.cover) cover = url;
      urls.set(slotLine(slot), url && !slot.cover ? `![${slotCaption(slot)}](${url})` : "");
    }),
  );
  return {
    apply: (text) => replaceSlots(text, (slot) => urls.get(slotLine(slot)) ?? slotLine(slot)),
    cover,
  };
}
