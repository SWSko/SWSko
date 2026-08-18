# Radarový widget (`/widget/radar`)

Odľahčená celoobrazovková stránka s radarom, bez menu a pätičky — vhodná na telefón/tablet v aute, na vloženie do iného webu (iframe) alebo ako skratka na plochu.

## Čo to bude vedieť

- Radar SHMÚ na našej mape okresov, roztiahnutý na celú obrazovku (bez hlavičky, pätičky, zdieľania a exportov).
- Automatická obnova snímok každé 2 minúty, bez zásahu používateľa.
- Veľký, dobre čitateľný časový údaj poslednej snímky (Europe/Bratislava) a stav načítania.
- Voliteľné prepínače cez adresu (query parametre):
  - `?anim=1` — animovaná slučka posledných snímok, inak len najnovšia snímka
  - `?ui=0` — skryje aj minimálne ovládanie (čistý obraz)
  - `?dark=1` — tmavší podklad pre nočnú jazdu
- Bránenie uspaniu obrazovky (Wake Lock), keď to prehliadač podporuje.
- Veľké dotykové plochy, žiadne malé tlačidlá.

## Čo to nebude

- Nebude to bežať priamo na displeji Android Auto — ten webové stránky nezobrazuje. Widget je určený na telefón/tablet uchytený v aute alebo na vloženie inde.

## Technické detaily

- Nová trasa `src/routes/widget.radar.tsx` (`/widget/radar`), `ssr: false`, s vlastným celoobrazovkovým layoutom.
- Aby sa nezobrazovala hlavička a pätička z `__root.tsx`, pridá sa v roote podmienka: pre cesty začínajúce `/widget/` sa vykreslí len `<Outlet />`.
- Znovupoužije sa existujúca logika radaru (`/api/public/radar/shmu/frames`, `SHMU_BOUNDS`, geojson okresov) v novom odľahčenom komponente `src/components/widget/RadarWidget.tsx` — bez exportov, tuning panelu a počítadla zobrazení.
- `head()` widgetu: vlastný titulok/popis + `robots: noindex` (nemá byť v indexe ani v sitemape).
- Odkaz na widget sa pridá do stránky Radar (malý text „Widget na celú obrazovku“) a do návodu.
