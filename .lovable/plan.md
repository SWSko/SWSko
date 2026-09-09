# Aerologické merania (Skew-T) v administrácii

Nová admin sekcia „Aerologické merania“, kde si vyberieš stanicu a termín (00Z / 12Z) a zobrazí sa
vertikálny profil atmosféry — Skew-T diagram s krivkou teploty a rosného bodu, vetrovými
zástavkami, hodografom a tabuľkou parametrov (CAPE, CIN, Lifted Index, PWAT, strihy vetra).

## Stanice

Stredná Európa, predvolená Viedeň:

- Viedeň – Hohe Warte (11035)
- Prostějov (11747)
- Praha – Libuš (11520)
- Budapešť – Pestszentlőrinc (12843)
- Poprad – Gánovce (11952)
- Wrocław (12425)
- Ľubľana (14015)
- Záhreb – Maksimir (14240)

## Ako to bude fungovať

- Vyberieš stanicu a deň, prepneš medzi 00 UTC a 12 UTC, prípadne skočíš na „posledné dostupné“
  meranie (systém skúsi najnovší termín a v prípade potreby sa vráti o jeden krok späť).
- Diagram sa vykreslí priamo v prehliadači, takže sa dá plynulo zväčšovať a je čitateľný aj na mobile.
- Ak meranie ešte nie je zverejnené, uvidíš zrozumiteľnú hlášku a ponuku najbližšieho staršieho termínu.
- Pod diagramom bude tabuľka parametrov a poznámka o zdroji dát (University of Wyoming / rádiosondáž).
- Voliteľne tlačidlo „Stiahnuť obrázok“ v rovnakej grafike ako ostatné exporty SWS.

## Čo bude na obrazovke

```text
[ Stanica ▾ ]  [ Dátum ]  [ 00Z | 12Z ]        Wien-Hohe Warte, 12 UTC 8. 9. 2026

+--------------------------------------+   +---------------------+
|          Skew-T diagram              |   |     Hodograf        |
|  teplota / rosný bod / dráha častice |   +---------------------+
|  izotermy, izobary, adiabaty         |   | CAPE   353 J/kg     |
|  vetrové zástavky vpravo             |   | CIN    -14 J/kg     |
+--------------------------------------+   | LI     -3.8         |
                                           | PWAT   37 mm        |
                                           | LCL / LFC / EL      |
                                           | Shear 0-6 km        |
                                           +---------------------+
```

## Technické detaily

- Zdroj dát: `https://weather.uwyo.edu/wsgi/sounding?datetime=YYYY-MM-DD HH:00:00&id=<STNM>&type=TEXT:LIST&src=BUFR`
  (overené, vracia HTML s blokom `<PRE>`: PRES, HGHT, TEMP, DWPT, RELH, MIXR, DRCT, SPED, THTA…
  a druhý blok s odvodenými indexmi).
- `src/lib/sounding.functions.ts` — `createServerFn` s `.middleware([requireSupabaseAuth])`, overí rolu
  admin/moderátor cez `has_role`, stiahne a naparsuje text na DTO
  `{ station, timeUtc, levels: [...], indices: {...} }`. Volanie zo servera obchádza CORS.
  Cache v pamäti (`server-cache`) na 30 minút na kombináciu stanica+termín, plus `Cache-Control: private`.
- `src/lib/sounding-stations.ts` — zoznam staníc (WMO id, názov, krajina, nadm. výška).
- Chýbajúci termín: parser rozpozná text „Unable to retrieve the data“ a vráti
  `{ available: false, suggested: <predchádzajúci termín> }` namiesto výnimky.
- Vykreslenie: nový klientsky komponent `src/components/SkewTChart.tsx` na `<canvas>` —
  skew-T mriežka (izotermy sklonené o 45°, log-p os, suché a nasýtené adiabaty, čiary miešacieho pomeru),
  krivky T a Td, dráha vzduchovej častice s vyšrafovaným CAPE/CIN, vetrové zástavky.
  Hodograf ako samostatný malý canvas (`SkewTHodograph.tsx`).
- Výpočty (LCL, LFC, EL, CAPE, CIN, strihy) v `src/lib/sounding-math.ts` — použijú sa hodnoty
  z Wyoming indexov tam, kde ich zdroj poskytuje; dopočítame len to, čo chýba.
- Trasa: `src/routes/_authenticated/admin.aerologia.tsx` (chránené existujúcim admin layoutom)
  + nová dlaždica v `admin.index.tsx` s ikonou grafu.
- Export obrázka využije existujúce `report-image.ts` pomocníky (hlavička, logo, päta), aby grafika
  ladila s ostatnými SWS obrázkami.
- Bez zmien v databáze — dáta sa ťahajú na požiadanie.

## Poznámka

Wyoming poskytuje merania obvykle s odstupom 1–3 hodín po termíne sondáže, takže 12Z profil býva
dostupný popoludní. Presnosť a rozsah hladín závisí od zdroja, niektoré stanice môžu mať výpadky.
