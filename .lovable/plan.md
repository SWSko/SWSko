# Stav: rýchlosť, pamäť, kredity

## Rýchlosť (namerané teraz)

| Stránka | Čas prvej odpovede |
|---|---|
| Úvod `/` | 0,13 s |
| `/radar` | 0,03 s |
| `/hlasenia` | 0,03 s |
| `/vietor` | 0,02 s |
| `/pocasie` | 0,66 s |

Oproti kontrole zo 17. 8. (úvod 1,28 s) je to výrazne lepšie. Jediná pomalšia stránka je `/pocasie` — čaká na dáta staníc ešte pred odoslaním stránky.

## Pamäť a databáza

- Databáza: **60 MB** (pred týždňom 55 MB), rast ~1 MB/deň.
- Najväčšie tabuľky: interný log naplánovaných úloh `job_run_details` **20 MB** (20 862 záznamov od 14. 8. — čistenie beží, ale tabuľka je nafúknutá a miesto sa nevracia), `station_history` 14 MB, `job_runs` 3,4 MB.
- Serverová pamäť: cache má stropy (200 kľúčov / 2 MB na hodnotu, radar 24 PNG), takže nerastie donekonečna.

## Kredity a dáta

- Aktuálna spotreba v tomto období: **982 kreditov** (jediný používateľ — vlastník).
- Kredity míňa hlavne práca so mnou v chate, nie prevádzka webu. Prevádzka (databáza, cron, sťahovanie SHMÚ) sa počíta samostatne a pri dnešnom objeme je malá.
- Najväčší generátor záznamov: `poll-lightning` beží **každú minútu** (1 440 spustení denne), plus 5 ďalších úloh každých 5–10 min. To je hlavný dôvod, prečo log úloh rastie na 20 MB.

## Navrhované úpravy (vyber si)

1. **Zmenšiť log naplánovaných úloh.** Skrátiť uchovávanie z 7 na 2 dni a raz zmazať nahromadené záznamy tak, aby sa miesto reálne vrátilo. Úspora ~18 MB.
2. **Sezónne obmedziť poller bleskov.** V zimných mesiacoch a v noci znížiť frekvenciu z 1 min na 5 min — menej záznamov, menej volaní.
3. **Zrýchliť `/pocasie`** rovnakým postupom ako úvodnú stránku: časový limit na čakanie na SHMÚ (~1,5 s) a doťahovanie zvyšku v prehliadači. Cieľ pod 0,3 s.
4. **Vyčistiť neaktívne úlohy** `daily-max-facebook` a `night-min-facebook` (sú vypnuté, len zavadzajú).

## Technické detaily

- Bod 1: úprava jobu `cron-history-cleanup` na `interval '2 days'` + jednorazový `vacuum full`/`truncate` starých záznamov.
- Bod 2: podmienka v `src/routes/api/public/hooks/lightning-poll.ts` alebo zmena `cron.schedule` podľa mesiaca.
- Bod 3: `src/routes/pocasie.tsx` loader — `Promise.race` s timeoutom, dáta dobehnú cez existujúce query kľúče.
