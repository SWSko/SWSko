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

## Schválené opravy

1. **Zrýchlenie úvodnej stránky.** Skrátiť čakanie na dáta pred odoslaním stránky (časový limit ~1,5 s pre SHMÚ + doťahovanie zvyšku v prehliadači), cieľ pod ~0,5 s.
2. **Upratanie nepoužívaných súborov** po zrušenom Súhrne dňa (`public/suhrn/`, `vzor-suhrn-dna.jpg`) — overené, že na ne nič neodkazuje.
3. **Čistenie logu naplánovaných úloh** — pravidelné mazanie záznamov starších ako 7 dní.

Generovanie obrázkov pre Facebook (chyba WASM) sa zatiaľ **nerieši** — podľa dohody počká na neskôr.

## Technické detaily

- Bod 1: `src/routes/index.tsx` loader — `Promise.race` s časovým limitom, dáta dobehnú v prehliadači cez existujúce query kľúče.
- Bod 2: zmazanie `public/suhrn/` a `public/vzor-suhrn-dna.jpg`.
- Bod 3: nový `pg_cron` job `delete from cron.job_run_details where end_time < now() - interval '7 days'`.
