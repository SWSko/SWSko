/**
 * Dosah javu okolo hlásenia — namiesto vyfarbenia celého okresu
 * kreslíme len okolie miesta, kde bol jav naozaj pozorovaný.
 */

/** polomer vplyvu jednotlivých javov v km */
const JAV_RADIUS_KM: Record<string, number> = {
  Búrka: 12,
  Krupobitie: 8,
  "Silný vietor": 12,
  Mrholenie: 10,
  Dážď: 10,
  "Prívalový dážď": 9,
  "Silný dážď": 9,
  Záplava: 7,
  Sneženie: 12,
  Poľadovica: 10,
  "Riziko poľadovice": 15,
  "Mrznúci dážď": 10,
  "Zmrznutý dážď": 10,
  "Tornádo / húľava": 5,
  Hmla: 12,
  "Vysoké teploty": 15,
  Mráz: 15,
  Iné: 8,
};

export const DEFAULT_RADIUS_KM = 10;

export function radiusKmForJav(typ: string): number {
  return JAV_RADIUS_KM[typ] ?? DEFAULT_RADIUS_KM;
}

/** Hlásenie bez súradníc má len ťažisko okresu — kreslíme ho nevýrazne a širšie. */
export const FALLBACK_RADIUS_KM = 16;
export const FALLBACK_OPACITY = 0.15;
