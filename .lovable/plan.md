# Radarový widget /widget/radar

## Čo to bude
Samostatná odľahčená stránka `/widget/radar` bez hlavičky, pásu máp a pätičky — len mapa na celú plochu, prepínač vrstvy a minimum ovládania. Určená na pripnutie na plochu telefónu, vloženie do iného webu (iframe) alebo zobrazenie na tablete v aute.

## Dôležité obmedzenie (Android Auto)
Android Auto nevie zobraziť webovú stránku ani PWA — na displeji auta bežia len natívne aplikácie zo schválených kategórií (navigácia, médiá, správy). Widget preto nebude vidieť priamo v Android Aute; bude plne funkčný na telefóne/tablete (aj v držiaku, v režime na celú obrazovku). Ak by si neskôr chcel naozaj obrazovku auta, znamenalo by to samostatnú natívnu Android aplikáciu — to je iný projekt mimo tohto webu.

## Obsah widgetu
- Prepínač **Radar / Blesky** (dve dlaždice hore, veľké dotykové plochy).
- **Radar**: posledná snímka SHMÚ s animáciou a časom snímku (rovnaké dáta ako `/radar`).
- **Blesky**: aktuálne výboje (rovnaké dáta ako `/blesky`).
- **Poloha**: tlačidlo „Moja poloha“ — po povolení GPS sa mapa vycentruje na používateľa, zobrazí sa značka a vety typu „zrážky 20 km severne od teba“ (existujúca logika Tu a teraz).
- **Hlásenia**: aktívne hlásenia v okolí do 100 km ako kompaktný pás pod mapou (počet + najbližšie tri, klik rozbalí zoznam).
- Automatická obnova dát každých 5 minút, čas poslednej aktualizácie v rohu.

## Vzhľad
Tmavý kontrastný podklad, veľké písmo a tlačidlá (min. 44 px), žiadne odkazy do zvyšku webu okrem malého loga SWS vpravo dole, ktoré vedie na hlavnú stránku.

## Technické detaily
- Nová trasa `src/routes/widget.radar.tsx` (`createFileRoute("/widget/radar")`), `ssr: false`, head s `robots: noindex` — widget nemá byť samostatne indexovaný.
- V `src/routes/__root.tsx` sa hlavička, pás máp a pätička nezobrazia, keď cesta začína na `/widget` (kontrola cez `useRouterState`), aby widget zaberal celú plochu aj v iframe.
- Znovupoužijú sa existujúce komponenty `RadarStaticMap` a `LightningMap` cez `ClientOnly` + `Suspense`; pre widget dostanú voliteľné props na skrytie vlastných popisov/legendy (kompaktný režim). Žiadna zmena ich dátovej logiky.
- Poloha a okolité javy cez existujúcu serverovú funkciu `getHereNow` (`src/lib/here-now.functions.ts`) — poloha sa neukladá.
- Hlásenia v okolí sa berú z rovnakého zdroja ako mapa hlásení, filtrované podľa vzdialenosti od GPS.
- Žiadne zmeny v databáze ani v migráciách.

## Mimo rozsahu
- Natívna Android Auto aplikácia.
- Generovanie embed kódu pre cudzie weby (dá sa doplniť neskôr, iframe URL bude fungovať už teraz).
