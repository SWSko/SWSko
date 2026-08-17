# Kontrola rýchlosti a "zdravia" webu

## Rýchlosť (namerané na živom webe swsko.sk)

| Stránka | Čas prvej odpovede |
|---|---|
| Úvod `/` | 1,28 s |
| `/radar` | 0,49 s |
| `/hlasenia` | 0,64 s |
| `/pocasie` | 0,65 s |

Veľkosť prvej odpovede je malá (29–44 kB), takže server je v poriadku. Najpomalšia je úvodná stránka — čaká na dáta (flash news + teploty) ešte pred odoslaním stránky.

Databáza má 55 MB, dopyty idú cez indexy (napr. `station_history` 95 894 indexových vyhľadaní vs. 167 prechodov celej tabuľky) — tu problém nie je.

## Zdravie: jedna reálna chyba

Automatické príspevky na Facebook zlyhávajú, pretože sa nedá načítať jadro na výrobu obrázkov (WASM modul `resvg`) v produkčnom prostredí:

- `reports-facebook` — **24 z 24 pokusov za posledných 24 h zlyhalo** (chyba: `No such module "wasm/resvg-...wasm"`)
- `night-min-facebook` — dnes ráno o 6:05 zlyhalo
- `daily-max-facebook` — včera večer o 20:05 zlyhalo

Ostatné automatické úlohy (blesky, zrážky, vietor, teploty, čistenie, chat) bežia bez chyby.

Menšie veci:
- V `public/` zostali nepoužívané súbory po zrušenom „Súhrne dňa“ (`public/suhrn/`, `vzor-suhrn-dna.jpg`) — cca 650 kB zbytočne v nasadení.
- Interný log naplánovaných úloh (`cron.job_run_details`) má 20 MB a nie je čistený — je to najväčšia tabuľka v databáze.

## Návrh opráv (na schválenie po bodoch)

1. **Oprava generovania obrázkov pre Facebook (priorita).** Zabaliť WASM súbor priamo do serverového balíka namiesto načítavania cez cestu/URL, aby fungoval aj po nasadení; overiť spustením úlohy ručne.
2. **Zrýchlenie úvodnej stránky.** Skrátiť čakanie na dáta pred odoslaním stránky (kratší časový limit pre SHMÚ + doťahovanie zvyšku v prehliadači), cieľ pod ~0,5 s.
3. **Upratanie nepoužívaných súborov** po zrušenom Súhrne dňa.
4. **Čistenie logu naplánovaných úloh** — pridať pravidelné mazanie záznamov starších ako 7 dní.

## Technické detaily

- Bod 1: `src/lib/svg-render.server.ts` — nahradiť načítanie `/wasm/resvg.wasm` cez URL/`origin` importom WASM ako modulu (`?module` / `@cf-wasm/resvg/workerd` s bundlovaným binárom), pravidlo v `vite.config.ts` už `CompiledWasm` obsahuje.
- Bod 2: `src/routes/index.tsx` loader — `Promise.race` s timeoutom, ostatné sekcie cez `useQuery` po hydratácii.
- Bod 4: nový `pg_cron` job `delete from cron.job_run_details where end_time < now() - interval '7 days'`.
