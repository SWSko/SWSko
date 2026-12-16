/** Shared browser/Worker protocol for the public Blitzortung stream. */
export const LIGHTNING_STREAM_NODES = [1, 2, 3, 8] as const;

export function blitzDecode(b: string): string {
  if (!b) return "";
  const dictionary: Record<number, string> = {};
  const chars = b.split("");
  let first = chars[0];
  let previous = first;
  const output = [first];
  let next = 256;
  for (let i = 1; i < chars.length; i++) {
    const code = chars[i].charCodeAt(0);
    const word = code < 256 ? chars[i] : (dictionary[code] ?? previous + first);
    output.push(word);
    first = word.charAt(0);
    dictionary[next++] = previous + first;
    previous = word;
  }
  return output.join("");
}

export function parseLightningMessage(
  raw: string,
): { time: number; lat: number; lon: number } | null {
  try {
    const message = JSON.parse(blitzDecode(raw)) as Record<string, unknown>;
    if (
      typeof message.lat !== "number" ||
      typeof message.lon !== "number" ||
      typeof message.time !== "number"
    )
      return null;
    // The provider's own map adds these offsets before any geographic filtering.
    const lat = message.lat + (typeof message.latc === "number" ? message.latc : 0);
    const lon = message.lon + (typeof message.lonc === "number" ? message.lonc : 0);
    const time = Math.floor(message.time / 1_000_000);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      !Number.isFinite(time) ||
      time <= 0 ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180
    )
      return null;
    return { time, lat, lon };
  } catch {
    return null;
  }
}
