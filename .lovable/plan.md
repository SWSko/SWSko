# Oprava a nový formát automatického uverejňovania na Facebook

## Čo je zlé teraz (overené)

V prehľade úloh (`job_runs`) je posledných 25 pokusov o FB príspevok neúspešných — každý s tou istou chybou:
`No such module "wasm/resvg-...wasm"`. Padá to od 19. 8. a týka sa všetkých troch úloh: hodinové hlásenia, denné maximá aj nočné minimá. Príčina: knižnica na prevod našich grafík (SVG) na obrázok sa v nasadenom prostredí nenačíta, takže sa príspevok nikdy nevytvorí.

## Nový hodinový príspevok

Každú celú hodinu, nonstop, sa uverejní jeden príspevok:

- **Obrázok:** vždy náš radar (mapa Slovenska s okresmi + aktuálna radarová snímka SHMÚ), generovaný priamo na serveri bez problémovej knižnice.
- **Text:** jednoduchý, napr.

```text
Aktuálna situácia na našom území
20. 8. 2026, 21:00

Búrky zasahujú okresy Nitra, Levice a Zlaté Moravce, hlásený je aj silný vietor v okrese Komárno.
Najsilnejšie zrážky sú momentálne nad juhozápadom Slovenska.
```

- Do textu sa doplnia javy len vtedy, keď sú splnené prahy:
  - **hlásenia** — viac ako 5 zasiahnutých okresov za poslednú hodinu,
  - **blesky** — aspoň jedna búrka (zhluk výbojov) nad SR,
  - **vietor** — aspoň oranžový, teda druhý stupeň nárazov.
- Ak nič z toho nie je splnené, príspevok aj tak vyjde — s radarom a vetou, že situácia je pokojná.
- Maximálne dve vety o najväčších nebezpečenstvách, žiadne dlhé zoznamy okresov.
- Odkaz na web a hashtagy pôjdu do prvého komentára (ako doteraz), aby neznižovali dosah.

## Ostatné FB úlohy

Denné maximá (22:00) a nočné minimá (8:00) prestali fungovať z rovnakého dôvodu. Opravím ich tou istou zmenou vykresľovania, aby opäť odchádzali.

## Technická časť

- `src/lib/svg-render.server.ts` — spoľahlivé načítanie rasterizačného jadra: priloženie WASM ako importovaný modul (namiesto cesty `wasm/...`), s fallbackom na stiahnutie a jasnou chybou v `job_runs`. Overenie sa spraví volaním hooku po nasadení.
- Nový `src/lib/radar-image.server.ts` — kompozícia radarovej snímky v čistom JS: podklad s okresnými hranicami + prekryv z `renderShmuPng` (`shmu-radar.server.ts`), bez závislosti na WASM. Tým je hodinový príspevok odolný, aj keby rasterizácia znovu zlyhala.
- Nový `src/lib/hourly-facebook.server.ts` — zber podkladov (hlásenia cez admin klienta, `lightning.server` pre búrky, `shmu-wind.server` + `wind-constants` pre stupeň vetra), zostavenie textu, publikovanie cez `publishPhotoToFacebook` + `commentOnFacebookPost`.
- Nový hook `src/routes/api/public/hooks/hourly-facebook.ts` cez `runJob("hourly-facebook", ...)`; `pg_cron` na `0 * * * *`. Doterajší job `reports-facebook` (`10 * * * *`) sa zruší, hodinový príspevok ho nahradí.
- Admin: existujúce tlačidlo na ručné odoslanie hlásení sa prepne na nový hodinový príspevok (`force`) vrátane náhľadu obrázka.
