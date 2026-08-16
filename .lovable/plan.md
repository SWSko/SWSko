Doladenie vizuálnej mapy zrážok — RainViewer

Cieľ: Znížiť počet falošných alebo príliš veľkých zafarbených plôch na `/zrazky`, pričom zostanú zobrazené skutočné zrážky. Zároveň umožniť adminovi iteratívne doladiť prahy bez zásahu do kódu.

```text
┌─────────────────────────────────────────┐
│  /zrazky  →  PrecipMap.tsx              │
│  · jemnejšia klasifikácia pixelov       │
│  · konfigurovateľné prahy                 │
│  · dvoj-snímkový persistence filter     │
│  · rozdielna vizuálna váha slabých/     │
│    silných zrážok                       │
├─────────────────────────────────────────┤
│  /admin/radar-tuning → admin panel      │
│  · live náhľad + posuvníky              │
│  · uložené v localStorage admina        │
└─────────────────────────────────────────┘
```

1. Parametrizovaná a prísnejšia klasifikácia farieb
   - Súbor: `src/lib/precip-field.ts`
   - `classifyPrecipPixel` bude prijímať voliteľný objekt prahov (`minIntensity`, `minSaturation`, `heavyHue`, `heavyRed`, `heavyPurple`), aby sa dala testovať rôzna prísnosť.
   - Predvolené prahy sprísnime:
     * zvýšime minimálnu jasovú hodnotu (max < 80 → 0),
     * pridáme pravidlo na odstránenie veľmi svetlých/bledých farieb, ktoré zodpovedajú slabým radarovým echa/virge,
     * zachováme dve úrovne: Dážď / Silný dážď.
   - Všetky konštanty presunieme na začiatok súboru a okomentujeme.

2. Konfigurovateľné prahy zhlukovania
   - Súbory: `src/lib/precip-clusters.ts`, `src/lib/precip-cells.ts`
   - Funkcia `analyzePrecip` bude prijímať objekt `thresholds` s hodnotami `erodeMinNeighbors`, `minCells`, `minAreaKm2`, `minAreaStrongKm2`, `levelMinCells`.
   - Pôvodné konštanty zostanú ako predvolené hodnoty, aby sa nič nerozbilo.
   - `PrecipMap.tsx` bude tieto prahy preberať z konfigurácie (bod 3) a odovzdávať do `analyzePrecip`.

3. Admin panel na live doladenie
   - Nová stránka: `src/routes/_authenticated/admin.radar-tuning.tsx`
   - Zobrazí:
     * posledný radarový snímok RainViewer (raw dlaždice) v malej náhľadovej mape,
     * overlay klasifikovanej mriežky,
     * posuvníky pre všetky prahy z bodov 1 a 2,
     * live náhľad výsledných zhlukov a okresov.
   - Aktuálna konfigurácia sa uloží do `localStorage` pod kľúčom `sws-radar-tuning`.
   - Zmena sa okamžite prejaví na `/zrazky` v tom istom prehliadači (číta sa z localStorage pri štarte mapy). Ak bude potrebné, môžeme neskôr presunúť do DB tabuľky `site_settings`.

4. Dvoj-snímkový persistence filter
   - Súbor: `src/components/PrecipMap.tsx`
   - Komponent si uchová predchádzajúcu mriežku z minulého načítania (10 min).
   - Bunka sa zobrazí na mape len vtedy, ak je prítomná aj v aktuálnom a aj v predchádzajúcom snímku. To odfiltruje krátkodobé radarové artefakty a virgu, ale udrží trvalejšie zrážky.
   - Pri prepínaní histórie cez timeline sa filter vypína, aby sa staré snímky zobrazili v plnej šírke.

5. Rozdielna vizuálna váha intenzít
   - Súbor: `src/components/PrecipMap.tsx`
   - Pre úroveň 1 (Dážď) použijeme:
     * nižšiu `fillOpacity` (0,15–0,25),
     * tenkú čiarkovanú hranicu,
     * pre veľmi malé zhluky iba obrys, bez výplne.
   - Pre úroveň 2 (Silný dážď) ponecháme plnú výplň a výraznejšiu hranicu.
   - Legenda a zoznam oblastí sa prispôsobia: slabší dážď sa zobrazí menej výrazne.

6. Debug informácie pre admina
   - V paneli z bodu 3 zobraziť tabuľku klasifikovaných zhlukov s hodnotami: počet buniek, plocha (km²), intenzita, okresy, dôvod, prečo prešiel / neprešiel filtrom.
   - Pomôže to pri ďalšom doladení, keď budeme vedieť, ktoré echo sa prejavilo a prečo.

Čo nebudeme robiť v tomto pláne:
   - Nepridávame Open-Meteo overenie nameraných zrážok — používateľ si vybral doladenie RainViewer.
   - Nezmeníme spôsob vyznačovania okresov (ostane konvexný obal, ako si želá používateľ).
   - Nemeníme automatické hlásenia — zmeny sa prejavia na neho cez spoločnú logiku, ale primárny cieľ je vizuálna mapa.

Technické detaily:
   - Žiadne nové závislosti — všetko využíva existujúce knižnice (Leaflet, RainViewer, fast-png).
   - Ak sa rozhodneme pre persistenciu cez DB, vytvorí sa jednoduchá migrácia `site_settings(key TEXT PRIMARY KEY, value JSONB)` s GRANTom pre `authenticated` a `service_role`. Zatiaľ však stačí localStorage.
   - Testovanie: porovnáme `/zrazky` počas obdobia bez dažďa (či sa nezobrazuje nič falošné) a počas dažďa (či sa stále zobrazuje správny rozsah).
