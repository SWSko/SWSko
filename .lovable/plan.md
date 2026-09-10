# Nový Radar z OPERA (MeteoGate / RODEO)

Jedna spoločná radarová sekcia pre celú Európu z otvorených dát EUMETNET OPERA. Nahradí doterajšie tri samostatné radary (SK, CZ, AT).

## Čo som overil (dnes, naživo)

- Celoeurópsky radarový kompozit OPERA je verejne dostupný bez registrácie a bez kľúča.
- Nová snímka každých 5 minút; posledná dostupná bola stará ~6 minút.
- Licencia CC BY 4.0 — stačí uviesť zdroj (EUMETNET OPERA / MeteoGate).
- História 24 hodín dozadu, takže animácia aj spätné prezeranie fungujú.

## Nová sekcia „Radar"

- Veľká mapa **celej Európy** s jednou radarovou vrstvou — žiadne švy medzi krajinami ani chýbajúce oblasti.
- Priblíženie kamkoľvek (Slovensko, Česko, Rakúsko a ďalej) v tej istej mape.
- Animácia posledných ~2 hodín: play/pauza, krok vpred/vzad, časová os s časom snímky.
- Vrstvy na prepnutie: Zrážky (dBZ), Blesky.
- Tlačidlo „Stiahnuť obrázok" v rovnakej grafike ako ostatné mapy, vrátane verzie pre Instagram Stories.
- Farebná dBZ stupnica a pätka so zdrojom EUMETNET OPERA.
- V menu bude jediná položka **Radar** — spoločná pre všetky krajiny, nezávislá od prepínača SK/CZ/AT.

## Čo zmizne

- Stránky Radar SK, Radar CZ a Radar AT vrátane ich položiek v menu, mapových prepínačoch a v mape na sitemap.
- Odkazy na radar v úvodnej obrazovke a v mapových lištách povedú na novú spoločnú stránku.

## Čo zostáva nezmenené

- Zrážkové stránky, blesky, vietor, hlásenia a súhrnná mapa „Počasie SK a okolie" fungujú ďalej ako doteraz.
- Interné použitie národných radarov zostáva zachované tam, kde je potrebné presnejšie domáce dáta: vertikálny rez v administrácii, automatické hlásenia dažďa a obrázky pre Facebook. Používateľ ich ako samostatné stránky neuvidí.

## Náklady a záťaž

Server si snímku stiahne raz, prekreslí do obrázka pre mapu a uloží do krátkodobej cache — rovnako ako doteraz pri českom a rakúskom radare. Používatelia sťahujú len hotové obrázky. Žiadna nová databáza ani plánovaná úloha; jeden zdroj namiesto troch znamená skôr menej práce servera než dnes.

## Technické detaily

- Zdroj: verejný S3 bucket `openradar-24h` na `s3.waw3-1.cloudferro.com` (anonymný prístup), prefix `YYYY/MM/DD/OPERA/COMP/`, súbory `OPERA@<ts>@0@DBZH.h5` a `.tiff`. Zoznam snímok cez `?list-type=2&prefix=…`.
- Nový `src/lib/opera-radar.server.ts` v štýle `chmi-radar.server.ts`: výpis snímok, čítanie HDF5 cez existujúci `jsfive` (rovnaký bezpečný prístup ako v `radar-levels.server.ts`), dekódovanie `DBZH` s `gain`/`offset`/`nodata`/`undetect`.
- Projekcia: OPERA mriežka je Lambert Azimuthal Equal Area (ODIM `where/projdef`); rasterizácia do Web Mercator PNG na serveri, s dlaždicovaním alebo obmedzením rozlíšenia výstupu kvôli rýchlosti.
- Endpointy `src/routes/api/public/radar/opera/frames.ts` a `image.ts` so `server-cache`, ETagom a `stale-while-revalidate`; pri výpadku zdroja HTTP 200 s prázdnym výsledkom, nie 502 (ako pri INCA).
- Frontend: `src/routes/radar.tsx` prepísaný na `EuroRadarMap.tsx` (Leaflet `ImageOverlay`, predsťahovanie snímok pre plynulú animáciu), blesky cez `useLightning` s európskym bounding boxom.
- Odstrániť `src/routes/cz.radar.tsx`, `src/routes/at.radar.tsx`, `CzRadarMap.tsx`, `AtRadarMap.tsx` a ich odkazy v `nav-config.ts`, `MapBar.tsx`, `MapTabs.tsx`, `countries.ts`, `page-titles.ts`, sitemap. Serverové moduly `chmi-radar.server.ts` a `inca-radar.server.ts` a ich endpointy ponechať pre vertikálny rez, dažďovú detekciu a Facebook grafiku.
- Export cez nový `src/lib/euro-radar-image.ts` v štýle `region-image.ts` + `SocialDownloadButtons`.
- Aktualizovať `head()` stránky Radar, sitemap a texty v i18n (SK/EN/DE) v súlade s prebiehajúcim prekladom.
