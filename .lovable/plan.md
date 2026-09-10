# Čo by som doplnil, zmenil, opravil

Web má dnes: SK/CZ/AT počasie, radary (vrátane európskeho OPERA), blesky, hlásenia, diskusiu, deti, aerológiu, exporty, i18n, push. Nižšie návrhy zoradené podľa prínosu — **vyber si, ktoré body sa urobia**.

## 1. Drobné opravy a doladenie
- 1a — Atribúcia mapových podkladov: európsky radar má `attributionControl={false}`, ale používame OSM + Esri dlaždice — doplniť viditeľnú atribúciu (licenčná povinnosť OSM).
- 1b — `/radar-europa`: pri zlyhaní snímok zobraziť jednotný chybový stav s tlačidlom „Skúsiť znova“ namiesto len textu v lište.
- 1c — Prejsť hlavné stránky na mobile (375 px) a opraviť prípadné odrezané tabuľky/prekrývanie.
- 1d — OG obrázok pre `/radar-europa` a `/sk-a-okolie` (dnes chýba og:image, pri zdieľaní na FB nie je náhľad).

## 2. Rýchlosť a náklady
- 2a — Kešovanie odpovedí `/api/public/radar/opera/frames` a národných radarov s ETag + stale-while-revalidate (už čiastočne je; overiť a zjednotiť).
- 2b — Lazy načítanie ťažkých komponentov (Leaflet mapy, grafy) aj na úvodnej stránke — rýchlejšie prvé otvorenie na mobile.
- 2c — Audit vyžiadaných dát pri načítaní úvodu: zlúčiť viacero serverových volaní do jedného (menej requestov = menej kreditov).

## 3. Nový obsah / funkcie
- 3a — **Archív udalostí**: „Čo bolo dnes / tento týždeň“ — mapa a zoznam hlásení, búrok a extrémov za deň (hlásenia sa archivujú, len chýba verejný prehľad). Silné pre SEO aj zdieľanie. *(Pozn.: archív bol raz odstránený ako zbytočný — pridám len na vyžiadanie.)*
- 3b — **Porovnanie staníc**: vybrať 2–3 stanice a vidieť ich 24 h grafy vedľa seba.
- 3c — **Rekordy dňa aj pre CZ a AT** na ich úvodných stránkach (dnes len SK).
- 3d — **Hodinová predpoveď v „Moje počasie“** pre domovský okres (dnes len aktuálny stav + link).

## 4. Admin a údržba
- 4a — Prehľad zdravia automatiky v `/admin`: posledné behy pollerov (stanice, radary, blesky, facebook) s indikáciou zlyhania na jednom mieste (job_runs už existujú).
- 4b — Rýchle skrytie/zmazanie hlásenia priamo z mapy (klik na hlásenie → admin akcia), bez chodenia do zoznamu.

## Technické poznámky
- Body 1a/1b/1d sú malé úpravy v `EuroRadarMap.tsx`, `src/routes/radar-europa.tsx` a `head()` metadátach.
- 2c: spojiť napr. teploty+rekordy+moje počasie do jednej server fn.
- 3a: číta `reports_archive` + `job_runs`, nová routa so sitemap záznamom.
- 4a: read-only pohľad nad `job_runs` v existujúcom admin layoute.

**Postup:** označ body (napr. „1a, 1d, 4a“) a urobím presne tie.
