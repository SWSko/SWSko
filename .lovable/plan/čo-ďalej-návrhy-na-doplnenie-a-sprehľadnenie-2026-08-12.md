# Čo ďalej — návrhy na doplnenie a sprehľadnenie

Web má dnes pokryté: predpovede, aktuality, SWSkopédiu, návod, diskusiu, radar, blesky, zrážky, vietor, hlásenia, teploty a detail staníc, oblohu, push upozornenia, obrázkové exporty, štatistiky a admin. Nižšie sú návrhy zoradené podľa prínosu. Vyber, čo ideme robiť — nemusí to byť všetko.

## 1. Sprehľadnenie (bez novej funkcionality)

- **Jedna „Mapy“ stránka s prepínačom** — dnes sú radar, blesky, zrážky, vietor a hlásenia samostatné podstránky s vlastným kódom. Jeden spoločný rám s prepínačom vrstiev = menej klikania a jednotné ovládanie.
- **Zjednotené prázdne a chybové stavy** — jednotná hláška „dáta zo SHMÚ sú momentálne nedostupné“ / „žiadne hlásenia“ namiesto prázdnych blokov a rôznych textov.
- **Skeletony namiesto prázdnych miest** pri načítaní úvodnej stránky a tabuliek staníc.
- **Upratanie úvodnej stránky** — dnes ide za sebou 6 blokov (Flash, Moje počasie, obľúbené stanice, mapa hlásení, extrémy, obloha). Navrhujem poradie podľa dôležitosti a zbalenie obľúbených staníc + extrémov do jednej mriežky.

## 2. Nové funkcie s najväčším prínosom

- **Archív hlásení** — hlásenia po 45 minútach miznú. Prehľad „čo bolo dnes / tento týždeň“ s filtrom podľa okresu a javu. (Pozn.: /archiv bol raz odstránený — pridáme len ak to teraz chceš.)
- **Vyhľadávanie v hlavičke** — stránka `/hladanie` existuje, ale chýba rýchle pole s napovedaním priamo v menu.
- **Tiché hodiny pre push** — nedostávať upozornenia v noci, prípadne len pri najvyššom stupni.
- **Porovnanie staníc** — vybrať 2–3 stanice a vidieť ich 24 h grafy v jednom grafe.
- **Rekordy dňa na úvode** — malý pás „najteplejšie / najchladnejšie / najveternejšie práve teraz“.

## 3. Kvalita a nájditeľnosť

- **OG obrázky pre články a predpovede** — odkaz na Facebooku dnes nemá náhľad.
- **Štruktúrované dáta (JSON-LD)** pre články a SWSkopédiu.
- **Mobilná kontrola** — veľkosť dotykových plôch, čitateľnosť máp a tabuliek na malých displejoch.
- **Rýchlosť** — merateľné čísla pred/po (veľkosť balíčkov, prvé vykreslenie), lokálne ikony značiek namiesto unpkg.

## 4. Pre teba ako admina

- **Prehľad automatiky** — kedy naposledy zbehli pollery (blesky, vietor, teploty, história staníc) a či nezlyhali.
- **Moderovanie hlásení priamo z mapy** — rýchle skrytie/zmazanie nesprávneho hlásenia.

## Odporúčané poradie

1. Sprehľadnenie máp do jednej stránky s prepínačom
2. Jednotné prázdne/chybové stavy + skeletony
3. OG obrázky a JSON-LD
4. Tiché hodiny pre push
5. Prehľad automatiky v admine

## Technické poznámky

- Mapy: spoločný layout `src/routes/mapy.tsx` s `search`-param vrstvou, existujúce komponenty (`RadarMap`, `LightningMap`, `PrecipMap`, `WindMap`, `ReportsMap`) sa načítajú lazy; staré routy ostanú ako presmerovania kvôli odkazom.
- Stavy: malý komponent `EmptyState`/`DataError` použitý naprieč tabuľkami a mapami.
- OG: server route generujúca obrázok, alebo prvý obrázok článku do `head()` ako absolútna URL.
- Tiché hodiny: dve polia v profile + kontrola v `push-targeting.server.ts`.
- Prehľad automatiky: tabuľka `job_runs` plnená existujúcimi hookmi v `src/routes/api/public/hooks/*`.
