// Načítanie výškových máp z verejného úložiska (pripravuje GitHub Actions, scripts/upper).
import { aladinBase } from "@/lib/aladin";
import {
  unpackField,
  type UpperFrame,
  type UpperLevel,
  type UpperMeta,
  type UpperModel,
} from "@/lib/upper-temp";

/** Meta posledného behu modelu; null, ak súbor nie je dostupný. */
export async function fetchUpperMeta(model: UpperModel): Promise<UpperMeta | null> {
  const res = await fetch(
    `${aladinBase()}/upper/${model}.json?t=${Math.floor(Date.now() / 300_000)}`,
  );
  return res.ok ? ((await res.json()) as UpperMeta) : null;
}

export async function fetchUpperFrame(
  meta: UpperMeta,
  level: UpperLevel,
  i: number,
): Promise<UpperFrame> {
  const res = await fetch(
    `${aladinBase()}/${meta.base}/${level}_${String(i).padStart(3, "0")}.json`,
  );
  if (!res.ok) throw new Error("Snímka modelu chýba");
  const j = (await res.json()) as { t: string; gh: string; msl: string };
  return {
    t: unpackField(j.t, meta.scale),
    gh: unpackField(j.gh, meta.scale),
    msl: unpackField(j.msl, meta.scale),
  };
}
