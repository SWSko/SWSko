# Radar Európy z OPERA (MeteoGate / RODEO)

Áno, dá sa to použiť — a je to výrazne lepšie riešenie než skladanie mozaiky z jednotlivých národných radarov, ktoré sme predtým skúšali a odstránili.

## Čo som overil (dnes, naživo)

- Hotový celoeurópsky radarový kompozit OPERA je verejne dostupný bez registrácie a bez kľúča.
- Nová snímka každých 5 minút; posledná dostupná bola stará ~6 minút.
- Licencia CC BY 4.0 — stačí uviesť zdroj (EUMETNET OPERA / MeteoGate).
- K dispozícii sú tri produkty: odrazivosť (dBZ), intenzita zrážok a hodinový úhrn. História je 24 hodín dozadu, takže animácia aj krátka spätná os sú možné.

## Čo vznikne

Nová stránka **Radar Európa**:

- Veľká mapa Európy s radarovou vrstvou z jedného spoločného zdroja (žiadne švy medzi krajinami, žiadne chýbajúce oblasti ako predtým).
- Animácia posledných ~2 hodín: play/pauza, krok vpred/vzad, časová os s časom snímky.
- Vrstvy na prepnutie: Zrážky (dBZ), Blesky.
- Tlačidlo „Stiahnuť obrázok" v rovnakej grafike ako ostatné mapy, vrátane verzie pre Instagram Stories.
- Farebná dBZ stupnica a pätka so zdrojom EUMETNET OPERA.
- Položka „Radar Európa" v menu vedľa „Počasie SK a okolie".

Slovenský, český a rakúsky radar zostávajú nezmenené — tie sú detailnejšie a zostávajú hlavné pre národné stránky.

## Náklady a záťaž

Server si snímku stiahne raz, prekreslí do obrázka pre mapu a uloží do krátkodobej cache — rovnako ako pri českom a rakúskom radare. Používatelia teda sťahujú len hotové obrázky, nie pôvodné dátové súbory. Sťahovanie prebieha len na požiadanie, žiadna nová databáza ani plánovaná úloha.

## Technické detaily

- Zdroj: verejný S3 bucket `openradar-24h` na `s3.waw3-1.cloudferro.com` (anonymný prístup), prefix `YYYY/MM/DD/OPERA/COMP/`, súbory `OPERA@<ts>@0@DBZH.h5` a `.tiff`. Zoznam snímok cez `?list-type=2&prefix=…`.
- Nový `src/lib/opera-radar.server.ts` v štýle `chmi-radar.server.ts`: výpis snímok, načítanie HDF5 cez existujúci `jsfive` (rovnaký `safeGet()` prístup ako v `radar-levels.server.ts`), dekódovanie `DBZH` s `gain`/`offset`/`nodata`/`undetect`.
- Projekcia: OPERA mriežka je Lambert Azimuthal Equal Area (ODIM `where/projdef`). Rasterizácia do Web Mercator PNG prebehne na serveri s výrezom obmedzeným na zvolený európsky rám, aby bol výstup malý a rýchly.
- Endpointy `src/routes/api/public/radar/opera/frames.ts` a `image.ts` s `server-cache`, ETagom a `stale-while-revalidate`; pri výpadku zdroja vracať HTTP 200 s prázdnym výsledkom, nie 502 (rovnako ako pri INCA).
- Frontend: `src/routes/radar-europa.tsx` + `src/components/EuroRadarMap.tsx` (Leaflet `ImageOverlay`, predsťahovanie snímok pre plynulú animáciu), blesky cez `useLightning` s európskym bounding boxom.
- Export cez nový `src/lib/euro-radar-image.ts` v štýle `region-image.ts` + `SocialDownloadButtons`.
- Vlastný `head()` s názvom, popisom a OG tagmi; doplniť do sitemap a `nav-config.ts`.
- Texty stránky doplniť do i18n (SK/EN/DE) v súlade s prebiehajúcim prekladom.
