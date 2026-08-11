# Radar SHMÚ (odrazivosť) ako druhý zdroj na stránke Radar

## Čo som zistil

SHMÚ zverejňuje radarové dáta v dvoch podobách:

- **Hotové PNG obrázky** (to, čo vidíš na shmu.sk) — zoznam sa dá načítať z verejného API SHMÚ. Produkty: *Maximum (CMAX — odrazivosť)*, *CAPPI 2 km*, *EchoTop*, *1h úhrn zrážok*, *Blesky*. Nové snímky pribúdajú každých 5 minút, k dispozícii je aj história (~3 dni). Obrázky sú priehľadné vrstvy 800×550 px.
- **Surové HDF5 súbory** (ODIM) s presnými hodnotami dBZ — presnejšie, ale vyžadujú dekódovanie špeciálnou knižnicou; v prehliadači je to pomalé a náročné.

Odporúčam prvú cestu: PNG vrstvy od SHMÚ položené na našu mapu.

Poznámka: RainViewer už zobrazuje odrazivosť, len prevedenú na „intenzitu dažďa“ v hrubšom rozlíšení. SHMÚ CMAX je nad Slovenskom detailnejší a je to presne to, čo poznáš zo shmu.sk.

## Čo navrhujem urobiť

1. **Prepínač zdroja radaru** na stránke `/radar`: „RainViewer (Európa)“ / „SHMÚ (Slovensko)“. Predvolene zostáva RainViewer.
2. **Vrstva SHMÚ CMAX (odrazivosť)** — PNG prekrytie mapy Slovenska s animáciou posledných ~10 snímok (cca 50 minút) a rovnakým ovládaním prehrávania ako teraz.
3. **Voľba produktu** pri zdroji SHMÚ: Odrazivosť (CMAX), CAPPI 2 km, EchoTop, 1h úhrn zrážok.
4. **Legenda dBZ** pri zapnutom SHMÚ radare a označenie zdroja („© SHMÚ“) vrátane času snímky.
5. Vrstva oblačnosti (EUMETSAT) a popisky miest zostávajú funkčné pri oboch zdrojoch.

Ak chceš, viem SHMÚ vrstvu pridať aj do widgetu na úvodnej obrazovke — to by bol ďalší, samostatný krok.

## Technické poznámky

- Nový server fn `src/lib/radar-shmu.functions.ts`: načíta `https://www.shmu.sk/api/v1/meteo/getradardata`, vráti posledných N položiek pre zvolený produkt (URL + čas), s krátkou cache (60 s) cez existujúci `server-cache.ts`. Ide cez server, aby sme obišli prípadné CORS a šetrili volania.
- V `RadarMap.tsx` pridať režim `source: "rainviewer" | "shmu"`; pri SHMÚ použiť `ImageOverlay` (react-leaflet) s pevným geografickým rámcom obrázka namiesto dlaždíc, s rovnakým predloadom a fade animáciou snímok.
- Geografický rámec obrázkov SHMÚ nie je v API uvedený — pri implementácii ho jednorazovo kalibrujem porovnaním hraníc SR na snímke s podkladovou mapou a uložím ako konštantu.
- Legenda dBZ ako malý statický komponent (farebná škála podľa palety SHMÚ).
