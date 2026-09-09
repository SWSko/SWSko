# Česko a Rakúsko: detail stanice, sťahovanie obrázkov, automatický dážď

Doplním tri veci, ktoré CZ a AT oproti Slovensku chýbajú.

## 1. Detail stanice a história

- Stanicu v zozname aj na mape teplôt pôjde rozkliknúť rovnako ako na Slovensku.
- V detaile bude 24-hodinový graf teploty, vetra a nárazov, dnešné minimum a maximum a čas posledného merania.
- Keďže české a rakúske merania sa ukladajú každých 30 minút, graf bude mať menej bodov ako slovenský — to je očakávané.
- Pribudne aj tabuľka denných záznamov pre danú stanicu.

## 2. Sťahovanie obrázkov

- Na stránkach `/cz/pocasie`, `/at/pocasie`, `/cz/vietor`, `/at/vietor`, `/cz/hlasenia`, `/at/hlasenia` pribudne tlačidlo na stiahnutie brandovaného obrázka — rovnaký vzhľad ako na Slovensku, len s obrysom a okresmi príslušnej krajiny.
- Bude aj varianta pre Instagram Stories, tak ako na SK.
- V pätičke obrázka bude uvedený správny zdroj (ČHMÚ, resp. GeoSphere Austria).
- Facebook automatika zostáva len pre Slovensko, ako sme sa dohodli.

## 3. Automatický dážď a zrážková stránka

- Pribudnú stránky `/cz/zrazky` a `/at/zrazky` s dvoma úrovňami „Dážď" a „Silný dážď", rovnako ako na SK.
- Automatické hlásenie dažďa sa bude vytvárať aj pre české a rakúske okresy — z českej radarovej mozaiky a z rakúskeho zrážkového poľa INCA.
- Rovnaké pravidlá ako na SK: hlásenie najviac raz za okres za 45 minút a automatické odstránenie, keď zrážky ustanú.
- Odkaz na Zrážky pridám do prepínača máp aj do menu pre obe krajiny.

## Poradie prác

1. Detail stanice a história pre CZ a AT
2. Sťahovanie obrázkov pre CZ a AT
3. Zrážkové stránky a automatický dážď

## Technické detaily

- `station-history.server.ts` / `.functions.ts` a `station-records.server.ts` dostanú parameter krajiny a budú čítať `cz_station_history` / rakúsky ekvivalent; `StationDetail` komponent sa parametrizuje namiesto kopírovania.
- Exporty: `temperature-image.ts`, `wind-image.ts`, `report-image.ts` a story varianty dostanú country-aware obrys (`cz-outline.geojson`, `at-outline.geojson`), okresné polygóny a text zdroja; render beží cez existujúci `social-render.server.ts`.
- Dážď: `precip.server.ts` sa parametrizuje podľa zdroja poľa — `chmi-radar.server.ts` pre CZ a `inca-radar.server.ts` pre AT — a napojí sa na `cz-auto.server.ts` / `at-auto.server.ts` s existujúcim cooldownom a čistením.
- Nové trasy `cz.zrazky.tsx` a `at.zrazky.tsx`, doplnenie do `CZ_MAP_LINKS`, `AT_MAP_LINKS` a `nav-config.ts`.
- Cron: dažďová kontrola pobeží spolu s existujúcimi 30-minútovými CZ/AT úlohami, zrážkové polia sa naďalej obnovujú každých 10 minút.
