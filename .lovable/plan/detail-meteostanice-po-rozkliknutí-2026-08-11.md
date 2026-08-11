# Detail meteostanice po rozkliknutí

## Odpoveď na otázku: zaťaží to server?

Prakticky nie. Kľúčové čísla z databázy:

- História meraní (`station_history`) má dnes ~10 000 riadkov za deň (89 staníc × 1 záznam / 10 min) a zaberá ~2,5 MB/deň.
- Detail sa načíta len vtedy, keď ho niekto otvorí — nie pri každom zobrazení zoznamu.
- Aktuálne hodnoty (vlhkosť, vietor, tlak, zrážky, sneh, slnko) už zo SHMÚ sťahujeme, len ich v zozname nezobrazujeme. Detail teda nepridá ani jeden dopyt navyše na SHMÚ.

Jediné, čo treba doriešiť, je rast histórie: dnes sa nemaže, takže by za rok narástla na ~3,5 milióna riadkov. Preto plán obsahuje aj čistenie a predpočítané rekordy.

## Čo pribudne

### 1. Detail stanice (klik na riadok v „Aktuálne teploty“)
Otvorí sa panel s tromi časťami:

- **Teraz** — teplota, vlhkosť, vietor a smer, nárazy, tlak, zrážky, sneh, slnečno + čas merania (rovnaký vzhľad, ako má dnes kartička obľúbenej stanice).
- **Priebeh** — graf za posledných 24 hodín (teplota, vietor, nárazy) — už existuje, len sa presunie sem.
- **Rekordy** — najvyššia a najnižšia nameraná teplota (s dátumom a časom), najvyšší denný úhrn zrážok (s dátumom), najsilnejší náraz vetra (s dátumom a časom).

### 2. Rekordy stanice
Rekordy sa počítajú z toho, čo máme uložené — teda od 10. 7. 2026 pre teploty (denné extrémy staníc) a od 9. 8. 2026 pre vietor. Pri každom rekorde bude poznámka „od <dátum>“, aby to nevyzeralo ako historický rekord za desaťročia.

Zrážky zatiaľ neukladáme vôbec — doplní sa ich zber, takže úhrn sa začne rátať odo dňa nasadenia.

### 3. Údržba dát (aby to nerástlo donekonečna)
- Podrobná história meraní sa bude držať 14 dní (graf potrebuje len 24 h, 14 dní je rezerva).
- Rekordy sa raz denne prepočítajú do malej tabuľky, takže detail stanice číta jeden riadok namiesto prehľadávania miliónov záznamov.

## Technické detaily

- `src/lib/station-history.server.ts`: do snapshotu pribudnú stĺpce `humidity`, `pressure`, `rain`, `snow`, `wind_dir` (migrácia rozšíri `station_history`).
- Nová tabuľka `station_records` (station_id, name, max/min temp + čas, max gust + čas, max denný úhrn zrážok + deň, since_day) s RLS `SELECT TO anon` a GRANTmi.
- Nový hook `/api/public/hooks/station-records-rebuild` + denná cron úloha (00:40 UTC): prepočíta rekordy z `station_daily_extremes` a `station_history`, zároveň zmaže `station_history` staršiu ako 14 dní.
- Nová serverová funkcia `getStationRecords({ stationId })` v `src/lib/station-records.functions.ts`, cache 30 min + `Cache-Control: s-maxage=1800`.
- `src/components/StationTable.tsx`: riadok bude klikateľný (hviezdička zostáva samostatné tlačidlo), otvára `StationDetailSheet` s `StationDetailCard` + `StationHistoryChart` + rekordy.
- Denný úhrn zrážok: SHMÚ `zra_uhrn` je minútová hodnota; denný úhrn sa spočíta ako súčet zaznamenaných hodnôt za deň — pri 10-minútovom vzorkovaní ide o odhad, čo bude v UI označené ako „orientačné“.

## Čo sa nemení
- Interval sťahovania zo SHMÚ (10 min) ani počet dopytov naň.
- Zoznam staníc a jeho vzhľad okrem toho, že riadok je klikateľný.
