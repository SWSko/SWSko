import { setResponseHeader } from "@tanstack/react-start/server";
import { cached } from "@/lib/server-cache";
import { districtCenter } from "@/lib/district-centers";
import { fetchNowcast, type Nowcast } from "@/lib/nowcast.data";

/** Kľúč cache po 5 minútach — nowcast sa mení rýchlo. */
function slotKey(now = new Date()): string {
  return String(Math.floor(now.getTime() / (5 * 60_000)));
}

export async function loadNowcast(okres: string): Promise<Nowcast> {
  setResponseHeader("Cache-Control", "public, max-age=180, s-maxage=300");
  const center = districtCenter(okres);
  if (!center) throw new Error("Okres sa nenašiel.");

  return cached(`nowcast:${center.name}:${slotKey()}`, 5 * 60_000, () => fetchNowcast(center));
}
