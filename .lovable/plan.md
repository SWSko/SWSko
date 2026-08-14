# Zamknúť automatické úlohy kľúčom

## Prečo
Web má „zadné dvierka“, cez ktoré sa každý večer samo spustí zverejnenie obrázka s teplotami na Facebook (a podobne aj sťahovanie bleskov, zrážok, denný súhrn). Dnes sú tieto dvierka odomknuté — teoreticky ich vie spustiť aj cudzí človek. Nič by nezničil, ale mohol by vzniknúť príspevok navyše alebo zbytočné načítanie servera.

## Čo sa zmení
- Vytvorí sa tajný kľúč (dlhé náhodné heslo), ktorý pozná len tvoj web.
- Každá automatická úloha bude tento kľúč vyžadovať. Bez neho odpovie „nemáš prístup“ a nič nespraví.
- Plánovač, ktorý úlohy spúšťa, sa nastaví tak, aby kľúč posielal — všetko teda pobeží ďalej presne ako doteraz, bez tvojho zásahu.
- Tlačidlá v administrácii ostávajú nezmenené (tie sú chránené prihlásením).

## Čo to neovplyvní
- Facebook stránku ani tvoj účet — token vie len uverejniť príspevok, nie meniť stránku či adminov.
- Návštevníkov webu, obsah ani databázu.

## Technické poznámky
- Nové tajomstvo `CRON_SECRET`; overenie hlavičky `x-cron-secret` v spoločnom pomocníkovi (`runJob`) pre všetky hooky pod `src/routes/api/public/hooks/*`.
- Porovnanie v konštantnom čase, pri nezhode odpoveď 401 bez detailov.
- Úprava cron záznamov v databáze, aby posielali hlavičku s kľúčom.
