import { fmt1 } from "@/lib/format-num";

/** Čas merania v miestnom čase, napr. „21:35“. */
export function hhmmLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
}

/** Zmena so znamienkom a slovenskou čiarkou: „+1,2“, „−0,4“, „0,0“. */
export function fmtDelta(n: number): string {
  if (n > 0) return `+${fmt1(n)}`;
  if (n < 0) return `−${fmt1(-n)}`;
  return fmt1(0);
}

/** Farba podľa prahov: prvý prah, ktorého `max` je väčší ako hodnota. */
export function scaleColor(
  scale: ReadonlyArray<readonly [max: number, color: string]>,
  v: number,
): string {
  return (scale.find(([max]) => v < max) ?? scale[scale.length - 1]!)[1];
}
