# Mapová konzola /mapa

Nová celoobrazovková stránka `/mapa` podľa nahratého návrhu: jedna veľká mapa, prepínač vrstiev nad ňou, bočný panel vpravo, časová os dole a rýchle hlásenie počasia. Existujúce stránky `/radar`, `/zrazky`, `/blesky`, `/vietor` a `/hlasenia` ostávajú bez zmeny.

## Rozloženie

```text
+--------------------------------------------------------------+
| hlavička webu                                                 |
+-----------------------------------------------+--------------+
| [Radar][Zrážky][Blesky][Vietor][Hlásenia]     | Teraz na SK  |
| [Moja poloha]                                 |  - búrky     |
|                                               |  - blesky/15 |
|                MAPA (na celú plochu)          |  - hlásenia  |
|                                               |              |
| [▶ ——|——|——| Teraz | +60 min ]  [stupnica]    |              |
|                       ( Nahlásiť počasie )    |              |
+-----------------------------------------------+--------------+
```

Na mobile: mapa na celú šírku, prepínač vrstiev navrchu, bočný panel sa presunie pod mapu, tlačidlo „Nahlásiť počasie“ ostáva plávajúce.

## Vrstvy

Jedna mapa, prepínanie bez načítania novej stránky. Vrstva sa drží v adrese (`/mapa?vrstva=radar`), takže sa dá zdieľať:

- **Radar** — radarová mozaika SHMÚ (to isté, čo je dnes na `/radar`)
- **Zrážky** — plochy zrážok
- **Blesky** — výboje za posledných 15 min
- **Vietor** — stanice s rýchlosťou a nárazmi
- **Hlásenia** — komunitné hlásenia so značkami

Vrstvy sa dajú kombinovať v tom zmysle, že hlásenia a blesky sa môžu zobraziť nad radarom (prepínateľné).

## Bočný panel „Teraz na Slovensku“

Tri riadky, každý klikateľný (prepne mapu na príslušnú vrstvu):

- počet aktívnych búrok
- počet bleskov za posledných 15 minút
- počet aktuálnych hlásení (posledných 45 minút)

Panel sa obnovuje automaticky rovnako často ako dnešné mapy.

## Rýchle hlásenie

Plávajúce tlačidlo **Nahlásiť počasie** otvorí panel:

1. poloha — „Použiť moju polohu“ (GPS) alebo klik do mapy
2. jav jedným klikom — Prší, Leje, Silno fúka, Búrka, Krúpy
3. odoslať, alebo „Rozšírené hlásenie“ → existujúci plný formulár

Hlásenie sa ukladá do rovnakej tabuľky a s rovnakými pravidlami ako dnes (vrátane prihlásenia a limitov), takže sa okamžite objaví na mape aj v hláseniach.

## Časová os s predikciou +60 min

Prehrávač dole: minulé snímky radaru (ako dnes) plus predĺženie o 60 minút dopredu. Predikcia sa počíta z pohybu zrážkových polí medzi poslednými snímkami — posun celej radarovej mozaiky podľa zisteného smeru a rýchlosti, v krokoch po 15 minútach. Budúce snímky sú vizuálne odlíšené (svetlejšie, štítok „predpoveď“) a doplní ich upozornenie, že ide o orientačný odhad, nie model.

## Technické detaily

- `src/routes/mapa.tsx` — nová trasa (`ssr: false`, vlastné `head()` metadáta), `ClientOnly` + `lazyRetry` pre mapu.
- `src/components/mapa/MapConsole.tsx` — rozloženie (mapa, panel, timeline, FAB), stav vrstvy cez search param.
- Vrstvy sa poskladajú z už existujúcich komponentov a dát: `RadarStaticMap`/`radar-image.ts`, `PrecipMap`, `LightningMap`, `WindMap`, `ReportsMap` — prerobené na vrstvy jednej Leaflet mapy namiesto samostatných máp.
- `src/components/mapa/NowPanel.tsx` — čerpá z `lightning.functions.ts`, `storm-cells.ts` a `reports.functions.ts`.
- `src/components/mapa/QuickReport.tsx` — nadstavba nad `reports.functions.ts`; „Rozšírené hlásenie“ presmeruje na `/hlasenia?nove=1`.
- Extrapolácia radaru: nový klientsky modul `src/lib/radar-forecast.ts` postavený na existujúcom `radar-motion.ts` (už počíta posun medzi snímkami) — bez ďalších volaní na server, teda bez nákladov navyše.
- Do menu pribudne odkaz **Mapa** ako prvá položka mapového pásu.

## Postup

1. Trasa `/mapa` + rozloženie a prepínač vrstiev (radar + hlásenia).
2. Doplnenie zvyšných vrstiev (zrážky, blesky, vietor).
3. Bočný panel „Teraz na Slovensku“.
4. Rýchle hlásenie.
5. Časová os s predikciou +60 min.

Po každom kroku sa dá pozrieť náhľad a doladiť.
