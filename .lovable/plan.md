# Poľsko a Maďarsko — čo to obnáša

Cieľ: obe krajiny budú fungovať rovnako ako Česko a Rakúsko — radar, zrážky, blesky, vietor, hlásenia, teploty, mapa podľa okresov, automatické hlásenia a upozornenia.

## Overené zdroje dát

- **Poľsko (IMGW)** — verejné dáta staníc fungujú, overené práve teraz: teplota, vietor, smer vetra, vlhkosť, úhrn zrážok, tlak, cca 60 staníc, obnova raz za hodinu. Obmedzenie: **nárazy vetra sa v tomto zdroji neuvádzajú**, iba priemerná rýchlosť.
- **Maďarsko (HungaroMet)** — verejné dáta staníc fungujú, overené: 10-minútové merania plus samostatný súbor s vetrom vrátane nárazov. Rovnaká kvalita ako pri SK.
- **Radar** — netreba nový zdroj, obe krajiny pokrýva európsky radarový kompozit, ktorý už na webe máme.
- **Blesky** — zdroj je celoeurópsky, stačí pridať hranice a okresy oboch krajín.

## Vplyv na rýchlosť a náklady

- Stránky sa nespomalia: každá krajina si ťahá len svoje dáta a nové stránky sa načítavajú samostatne.
- Na pozadí pribudnú dve sťahovania dát: Poľsko raz za hodinu (častejšie nemá zmysel, zdroj sa mení hodinovo), Maďarsko každých 30 minút — rovnako ako CZ/AT.
- Databáza porastie o históriu staníc: cca +60 staník PL a +130 HU. Pri rovnakej retencii ako teraz ide o rádovo desiatky MB ročne — zanedbateľné.
- Mapy okresov: použijeme zjednodušené hranice, aby súbory boli malé (do ~150 kB na krajinu), inak by sa mapa na mobile načítavala pomaly.

## Čo sa urobí

1. Pridanie PL a HU medzi krajiny webu (prepínač na úvode, cesty `/pl/...` a `/hu/...`, sekcie v menu „Počasie PL" a „Počasie HU").
2. Hranice a okresy oboch krajín pre mapy a priradenie javov k okresu.
3. Napojenie staníc: teploty, vietor, zrážky, história, rebríčky najteplejších/najchladnejších, detail stanice.
4. Stránky pre každú krajinu: radar, zrážky, blesky, vietor, hlásenia, počasie (mapa teplôt + rekordy), predpoveď na 3 dni podľa okresov.
5. Hlásenia: používateľské hlásenia s výberom obce v danej krajine, mazanie pre adminov, sťahovanie obrázkov v rovnakej grafike ako SK.
6. Automatické hlásenia a upozornenia: búrky (5 výbojov v okrese), silný vietor, mráz, horúčavy, dážď — rovnaké prahy a 45-minútový cooldown.
7. Profil: PL a HU medzi voliteľnými krajinami bydliska a obľúbených miest.

## Známe obmedzenia

- **Poľsko: bez nárazov vetra.** Buď sa mapa vetra bude zobrazovať z priemernej rýchlosti (upozornenia budú menej citlivé), alebo pri PL doplníme nárazy z modelových dát Open-Meteo. Odporúčam druhú možnosť.
- Poľské dáta sa aktualizujú len raz za hodinu, takže automatické hlásenia budú v PL pomalšie než na SK.
- Facebook zostáva len pre Slovensko.

## Technické detaily

- `src/lib/countries.ts`: rozšíriť `CountryCode` o `PL`/`HU` + konfigurácie a `countryFromPath`.
- Nové `src/lib/imgw-current.server.ts`, `omsz-current.server.ts` (rozbalenie ZIP/CSV), `pl-stations.ts`, `hu-stations.ts`, `pl-districts.ts`, `hu-districts.ts` podľa vzoru `chmi-*` / `cz-*`.
- Nové tabuľky `pl_station_history`, `hu_station_history` (rovnaká štruktúra ako `cz_station_history`) s GRANT + RLS iba na čítanie.
- GeoJSON hraníc a okresov (NUTS 3, zjednodušené) do `public/data/`.
- Routy `src/routes/pl.*.tsx` a `hu.*.tsx` podľa `cz.*.tsx`; `country-image.ts` a `country-map-image.ts` rozšíriť o nové kódy.
- Nové `pg_cron` úlohy: PL `0 * * * *`, HU `*/30 * * * *`; radar zostáva spoločný.
- Rozšíriť `reports.country`, `profiles.home_country`/`notif_countries` o nové hodnoty a `sitemap.xml`.

Rozsah: cca 25–30 nových/upravených súborov na krajinu, realisticky v dvoch krokoch — najprv Maďarsko (lepšie dáta), potom Poľsko.
