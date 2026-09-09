# Radar strednej Európy

Nová stránka `/radar-europa` s radarovou mozaikou pre strednú Európu (SK, CZ, AT, PL, HU, DE, SI, HR), animáciou posledných snímok, bleskami a sťahovaním obrázka.

## Zdroj dát

Používame RainViewer — voľne dostupnú radarovú mozaiku, ktorá pokrýva celú Európu a už je na webe zapojená ako záložný zdroj pri slovenskom radare. Aktualizuje sa každých 10 minút a poskytuje aj históriu posledných zhruba dvoch hodín, takže animácia je bez ďalších nákladov.

Nad Slovenskom, Českom a Rakúskom sa navrchu môže voliteľne prekryť podrobnejšia domáca mozaika (SHMÚ, ČHMÚ, GeoSphere), aby bola naša oblasť ostrejšia. Prepínač „Detail SK/CZ/AT" bude predvolene zapnutý.

## Blesky

Živé výboje zo siete Blitzortung, ktorá je celoeurópska — na tejto stránke rozšírime výrez na celú strednú Európu, takže uvidíme aj búrky v Poľsku, Maďarsku či Nemecku. Vrstva sa dá vypnúť.

## Čo bude na stránke

- Veľká mapa strednej Európy s radarom
- Prehrávanie animácie (play/pauza, krok vpred/vzad, časová os s časom snímky)
- Prepínače vrstiev: Zrážky, Blesky, Detail SK/CZ/AT
- Tlačidlo „Stiahnuť obrázok" — brandovaný export v rovnakej grafike ako ostatné mapy, vrátane verzie pre Instagram Stories; do obrázka sa dostanú len zapnuté vrstvy
- Farebná dBZ stupnica a pätka so zdrojmi dát

## Zaradenie v menu

Položka „Radar Európa" pribudne v menu vedľa sekcie „Počasie SK a okolie", aby sa nemiešala s národnými sekciami.

## Technické detaily

- Nová trasa `src/routes/radar-europa.tsx` + komponent `src/components/EuroRadarMap.tsx` postavený na existujúcom `RadarMap` (Leaflet, RainViewer dlaždice, predsťahovanie snímok kvôli plynulej animácii).
- Výrez mapy cca 44–56 °N, 5–27 °E s obmedzeným oddialením; vlastný výškový pomer pre mobil aj desktop ako pri mape „SK a okolie".
- Blesky cez existujúci hook `useLightning` s rozšíreným bounding boxom (parametrizujeme ho, SK stránky zostanú nezmenené).
- Export cez nový `src/lib/euro-radar-image.ts` v štýle `region-image.ts` (spoločné `report-image` helpery, `drawDbzScale`, hranice štátov jemnou bielou) + `SocialDownloadButtons`.
- Žiadne nové tabuľky ani cron úlohy; RainViewer sa volá priamo z prehliadača, takže záťaž databázy a kreditov sa nemení.
- Vlastný `head()` s názvom, popisom a OG tagmi.
