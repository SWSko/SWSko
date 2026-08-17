# Radar SHMÚ (opendata) — overenie a zapojenie

## Čo som overil (naživo, dnes 17:32)

Áno, je to pravda. Adresár je verejný, bez prihlásenia a bez kľúča:

- Nový snímok každých **5 minút**, na server sa dostane s oneskorením ~5–6 min (posledný: 15:25 UTC, publikovaný 15:31).
- Súbory ~550 kB, formát **HDF5 (ODIM_H5)** — overené podľa hlavičky súboru.
- Dostupné produkty pre slovenský kompozit: `zmax` (max. odrazivosť), `cappi2km`, `etop`, `pac01` (hodinový úhrn), plus popis v `composite/metadata/Radar_udaje_SHMU_SK.pdf`.
- Archív po dňoch (`20260803/` … dnes), teda aj história.
- Server **neposiela CORS hlavičky** → prehliadač si to nestiahne priamo, musí ísť cez náš server.

Rozdiel oproti dnešnému RainVieweru: SHMÚ je priamo zdrojový slovenský kompozit v plnom rozlíšení a s reálnymi hodnotami dBZ, nie prefarbené dlaždice. Presne to rieši nesúlad, ktorý si videl medzi našou mapou a radarom SHMÚ.

## Háčik, ktorý treba brať vážne

HDF5 nie je obrázok. Náš server (edge runtime) musí súbor stiahnuť, prečítať dátovú maticu, prepočítať ju z radarovej projekcie do mapovej a vykresliť ako obrázok. To sa dá čistou JavaScriptovou knižnicou, ale je to nová vec, ktorá sa musí najprv prakticky overiť — kým to nezbehne, nemá zmysel prerábať mapu.

Preto navrhujem postup po etapách, s tým, že RainViewer zostáva funkčný, kým SHMÚ vrstva nie je spoľahlivá.

## Etapa 1 — technické overenie (bez zmien na webe)

- Serverový endpoint, ktorý stiahne najnovší `zmax` súbor, prečíta z neho dáta a vráti diagnostiku: rozmery mriežky, projekciu, rozsah hodnôt, čas snímku.
- Ak čítanie HDF5 v našom runtime nezbehne, tu sa zastavíme a poviem to rovno — žiadne polovičné riešenie sa nenasadí.

## Etapa 2 — vrstva „Radar SHMÚ“ na mape

- Serverový endpoint vráti hotový PNG obrázok posledného snímku, prepočítaný do mapovej projekcie, s priehľadným pozadím a našou farebnou škálou.
- Krátka cache (~2 min), aby nás opakované návštevy nestáli výkon a nezaťažovali SHMÚ.
- Na `/radar` pribudne prepínač zdroja: **SHMÚ** (predvolené pre SR) / **RainViewer** (zahraničie, širší záber).
- Animácia posledných ~6 snímkov (30 min) z toho istého zdroja.

## Etapa 3 — automatické hlásenia zo SHMÚ dát

- Detekcia dažďa prestane odhadovať intenzitu z farby obrázka a začne čítať skutočné dBZ.
- Prahy sa nastavia meteorologicky: bežný dážď od ~25 dBZ, silný od ~45 dBZ, namiesto dnešného odhadovania z odtieňa.
- Mapa `/zrazky`, export obrázkov aj automatické hlásenia budú používať tie isté hodnoty.

## Technické detaily

- Zdroj: `https://opendata.shmu.sk/meteorology/weather/radar/composite/skcomp/zmax/<YYYYMMDD>/T_PABV22_C_LZIB_<YYYYMMDDHHMM00>.hdf`
- Čítanie ODIM_H5 v JS (`jsfive`, prípadne WASM varianta), georeferencovanie z atribútov `/where` (projdef + rohové súradnice), prevzorkovanie do EPSG:3857.
- Endpointy pod `src/routes/api/public/radar/*`, obrázok sa na mape zobrazí ako prekryv nad podkladom.
- Zachovať dnešný `RainViewer` kód ako záložný zdroj pri výpadku SHMÚ.
- Do pätičky/atribúcie doplniť „Zdroj radarových dát: SHMÚ (opendata)“.

## Čo sa v tejto fáze nemení

Blesky, teploty, vietor, hlásenia používateľov a exporty ostávajú nedotknuté.
