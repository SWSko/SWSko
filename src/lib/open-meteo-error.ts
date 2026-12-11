/** Chyba Open-Meteo so stavom a dôvodom (napr. 429 „Daily API request limit exceeded“). */
export async function openMeteoError(label: string, res: Response): Promise<Error> {
  let reason = "";
  try {
    const body = (await res.json()) as { reason?: unknown };
    if (typeof body.reason === "string") reason = body.reason;
  } catch {
    // telo nie je JSON
  }
  return new Error(`${label} (Open-Meteo ${res.status}${reason ? `: ${reason}` : ""})`);
}
