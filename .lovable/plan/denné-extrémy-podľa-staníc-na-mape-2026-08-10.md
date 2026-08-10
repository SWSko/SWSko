# Denné extrémy podľa staníc na mape

Cieľ: na stránke Aktuálne teploty pribudne mapa, kde si vyberieš dátum a uvidíš pre každú meteostanicu jej denné maximum a denné minimum (celý kalendárny deň 00:00–24:00) vrátane času merania.

## Ako to bude fungovať

- Nad mapou bude výber dátumu (kalendár) s obmedzením na dostupný rozsah (~31 dní dozadu až dnes).
- Mapa Slovenska zobrazí pri každej stanici hodnoty `max / min` farebne odlíšené (rovnaká teplotná škála ako pri exportoch).
- Prepínač zobrazenia: „Maximum“ / „Minimum“ (menej prekrývania popiskov), plus zoznam/tabuľka pod mapou so všetkými stanicami, časmi a možnosťou zoradenia.
- Existujúca záložka „Historické extrémy“ (celoslovenské) zostáva bez zmeny; toto pribudne ako nová záložka „Mapa podľa dní“.

## Dáta

- Nová tabuľka pre denné extrémy jednotlivých staníc (deň, ID stanice, názov, súradnice, max + čas, min + čas).
- Rovnaký zdroj a rovnaká kontrola vierohodnosti meraní ako doteraz (filter chybných senzorov).
- Jednorazové doplnenie celého dostupného archívu SHMÚ (~31 dní), potom automatické pridanie nového dňa raz denne po polnoci.
- Ak pre zvolený dátum ešte nie sú dáta, mapa to jasne oznámi.

## Technické detaily

1. Migrácia: tabuľka `station_daily_extremes` (`day`, `station_id`, `station_name`, `lat`, `lon`, `max_temp`, `max_time`, `min_temp`, `min_time`, `processed_files`), PK `(day, station_id)`, GRANT SELECT pre `anon`/`authenticated`, GRANT ALL pre `service_role`, RLS s verejným čítaním, zápis len servisnou rolou.
2. `src/lib/temp-extremes.server.ts` rozšíriť: pri prechode archívnych súborov dňa udržiavať aj mapu per-stanica (max/min + čas) a upsertovať do novej tabuľky. Zdieľa sa rovnaký beh, takže nepribudnú ďalšie externé volania.
3. Backfill endpoint `/api/public/hooks/temp-extremes-backfill` prepočíta dni znova (vynulovaním `processed_files` pre per-station tabuľku), aby sa doplnil celý archív; spustím ho jednorazovo dávkovo.
4. Nová serverová funkcia `getStationDailyExtremes({ day })` v `src/lib/observations.functions.ts` + `getAvailableExtremeDays()` pre rozsah kalendára, s cache hlavičkami ako pri ostatných.
5. Nový komponent `src/components/StationDayExtremesMap.tsx` — Leaflet mapa (client-only, ako ostatné mapy) s markermi/popiskami a farbami z `tempColor`, plus datepicker (shadcn Calendar v Popoveri s `pointer-events-auto`) a tabuľka pod mapou.
6. `src/routes/pocasie.tsx` — pridať tretiu záložku „Mapa podľa dní“.

## Obmedzenia

- Spätne len ~31 dní (dokedy siaha minútový archív SHMÚ), ďalej sa už história zbiera trvalo.
