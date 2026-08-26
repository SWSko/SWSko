# Pridať model DWD ICON-D2 do predpovede okresov

Pridať vysokorozlišovací model **DWD ICON-D2 (2,2 km)** ako samostatný riadok do porovnania modelov na `/predpoved-okresy`.

## Čo sa zmení

- V tabuľke „Porovnanie modelov“ pribudne nový riadok **ICON-D2 (2,2 km)** medzi existujúcimi modelmi.
- Dáta sa budú načítavať z Open-Meteo pre parameter `models=...,icon_d2,...` rovnako ako ostatné modely.
- SEO popisok stránky sa aktualizuje z „6 modelov“ na „7 modelov“.

## Ako to bude fungovať technicky

- Do `FORECAST_MODELS` v `src/lib/district-forecast.data.ts` sa pridá nový záznam:
  ```text
  { id: "icon_d2", label: "ICON-D2 (2,2 km)" }
  ```
- Parser už používa generickú funkciu `pick(name, model.id)`, takže nový stĺpec `temperature_2m_max_icon_d2` a ostatné denné premenné sa automaticky spracujú.
- V route `src/routes/predpoved-okresy.tsx` sa upraví text „6 modelov“ → „7 modelov“ v popisku a `og:description`.
- Cachovanie, šanca na búrky aj vizuálne karty zostanú bez zmeny.

## Čo zostáva mimo rozsah

- Iné modely (ICON-EU, GEM atď.) sa nepridávajú.
- UI sa neredizajnuje, len pribudne jeden riadok tabuľky.

## Overenie

- Načítanie stránky `/predpoved-okresy?okres=Bratislava` vráti 7 modelov vrátane ICON-D2.
- Ak Open-Meteo pre daný okres nevráti `icon_d2` denné dáta, riadok sa nezobrazí (existujúca ochrana `if (!tempMax.length) continue`).
