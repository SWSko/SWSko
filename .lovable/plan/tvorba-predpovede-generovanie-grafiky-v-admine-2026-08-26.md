# Tvorba predpovede — generovanie grafiky v admine

Nová admin sekcia, kde admin ručne zadá údaje a text a vygeneruje sa branded obrázok v rovnakom vizuálnom štýle ako existujúce mapové exporty (radar, teploty, vietor).

## Ako to bude fungovať

1. V admine pribudne dlaždica **Tvorba predpovede** (`/admin/tvorba-predpovede`).
2. Vľavo formulár, vpravo živý náhľad grafiky (prekresľuje sa pri každej zmene).
3. Formulár obsahuje:
   - Nadpis (napr. „Predpoveď na stredu 27. 8.“) a dátum platnosti
   - Sprievodný text (2–4 riadky, zalamuje sa automaticky)
   - Teploty: min a max pre celé Slovensko + voliteľne hodnoty pre regióny (západ, stred, východ)
   - Vietor: rýchlosť, nárazy, smer
   - Ikony počasia: admin klikne na mapu (alebo vyberie región) a priradí symbol — jasno, polojasno, oblačno, dážď, prehánky, búrky, sneh
4. Grafika = mapa okresov Slovenska (rovnaký podklad ako hlásenia/teploty) s rozmiestnenými ikonami počasia a hodnotami teplôt, panel s vetrom, sprievodný text dole, logo a pätička SWS.
5. Tlačidlá: **Stiahnuť FB (1200 × 1200)** a **Stiahnuť IG Story (1080 × 1920)** — cez existujúci `SocialDownloadButtons` a `toStoryImage`.

Rozsah: jednodňová predpoveď (jedna mapa). Bez automatického ťahania čísel z modelov a bez automatického zverejňovania na Facebook.

## Technické detaily

- `src/lib/forecast-image.ts` — nový renderer `renderForecastImage(input)` na canvase 1200 × 1200; využije existujúce helpery z `src/lib/report-image.ts` (`createCanvas`, `drawHeader`, `drawGlassPanel`, `drawWrapped`, `drawFooter`, `makeProjection`, `polygonsOf`) a farby teplôt z `tempColor` v `src/lib/temperature-image.ts`.
- `src/lib/forecast-image.types.ts` — typ vstupu (nadpis, dátum, text, teploty, vietor, pole ikon s pozíciou).
- `src/components/ForecastComposer.tsx` — formulár + náhľad + download tlačidlá (`SocialDownloadButtons`, `toStoryImage` pre story formát).
- `src/routes/_authenticated/admin.tvorba-predpovede.tsx` — nová trasa s `head()` metadátami; pridanie dlaždice do `SECTIONS` v `admin.index.tsx`.
- Ikony počasia kreslené vektorovo na canvas (slnko, oblak, dážď, búrka, sneh) — bez externých assetov, aby fungoval aj serverový render neskôr.
- Náhľad renderuje klient (browser canvas), rovnako ako `TemperatureImageExport`.
