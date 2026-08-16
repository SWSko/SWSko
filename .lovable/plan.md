# Presnejšie vyznačovanie javov namiesto celých okresov

## Problém

Dnes sa pri daždi, búrke či vetre vyfarbí celý okres. Pri veľkých okresoch to klame: v Skalici môže byť búrka a v Holíči jasno, no na mape svieti celá plocha rovnako.

## Riešenie

Okresy zostanú len ako svetlý podklad s hranicami. Navrch sa kreslí to, čo naozaj vieme zmerať:

- **Zrážky** — plocha radarového echa (už ju počítame pri detekcii zhlukov), nie okres.
- **Blesky** — miesta výbojov a ich zhluky, s dosahom okolo jadra búrky.
- **Vietor** — bod meteostanice s dosahom podľa sily nárazu.
- **Hlásenia (ručné aj automatické)** — bod na súradniciach hlásenia s dosahom cca 10 km; automatické hlásenia z radaru dostanú tvar príslušnej radarovej oblasti.

Okres zostáva v texte hlásenia a v tooltipe („Búrka — okres Skalica, okolie obce …“), takže sa nič nestráca, len sa prestane maľovať plocha, kde jav nie je.

## Ako to bude vyzerať

```text
pred:  [celý okres Skalica vyfarbený modrou]
po:    [okres len obrysom]  +  [presná modrá plocha radaru nad severom okresu]
```

Tooltip a legenda ostávajú rovnaké. Zoomovanie a klikanie funguje ako doteraz.

## Rozsah

1. Mapa zrážok `/zrazky` — radarové plochy namiesto vyfarbených okresov.
2. Mapa bleskov `/blesky` — zhluky výbojov namiesto okresov.
3. Mapa vetra `/vietor` — už dnes kreslí body staníc, zosúladí sa vzhľad dosahov.
4. Mapa hlásení (`/hlasenia` aj panel na úvode) — body s dosahom namiesto plných okresov.
5. Exportované obrázky (Facebook, stiahnutie) — rovnaká grafika ako na mape, aby sedeli.

## Technická poznámka

- Podklad: `DISTRICT_BASE_STYLE` v `src/lib/geo-utils.ts` zostane; odstráni sa per-okres `fillColor` v `ReportsMap.tsx` a v exportoch.
- Zrážky: `analyzePrecip` v `src/lib/precip-cells.ts` už vracia obrysy zhlukov — použijú sa priamo ako vrstva, okres sa naďalej počíta len na pomenovanie.
- Hlásenia: `reports.lat/lon` sa použijú na kruh s polomerom podľa typu javu; hlásenia bez súradníc dostanú fallback na ťažisko okresu s výraznejšie priehľadným kruhom.
- Exporty: `src/lib/report-image.ts`, `src/lib/reports-image.server.ts`, `src/lib/precip-image.ts`, `src/lib/lightning-image.ts`, `src/lib/wind-image.ts` sa upravia na rovnakú logiku.
