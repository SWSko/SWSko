# Čo by som na webe zmenil, doplnil a opravil

Prešiel som beh automatiky za posledných 48 hodín, veľkosti tabuliek v databáze a stránky webu. Dobrá správa: **žiadna automatická úloha teraz nezlyháva** (0 chýb za 24 h vo všetkých 18 naplánovaných úlohách).

## 1. Drobné chyby, ktoré by som opravil

**a) Nočné príspevky na Facebook**
Príspevok „o celej" sa spúšťa 24 hodín denne, teda aj o 1:00, 2:00, 3:00 a 4:00 ráno. Príspevok „o pol" beží len od 6:30 do 23:30. Navrhujem zjednotiť: obidva len v čase 6:00–23:30.

**b) Tri nedokončené behy zberu histórie staníc**
Úloha `station-history-poll` má za 48 h tri behy, ktoré sa spustili a nikdy sa neuzavreli (zostali v stave „nedokončené"). Nič sa nestratilo, ale v prehľade to vyzerá ako chyba — doplním časový limit a korektné ukončenie.

**c) Interné logy sa čistia málo**
Napriek dennému čisteniu má log naplánovaných úloh 13 MB a náš vlastný log 5,5 MB — spolu skoro tretina databázy. Tabuľka odpovedí `_http_response` (1,4 MB) sa nečistí vôbec. Skrátim retenciu.

## 2. Čo by som doplnil (podľa prínosu)

1. **Tiché hodiny pre upozornenia** — nedostávať push v noci, prípadne len pri najvyššom stupni.
2. **Prehľad zdravia automatiky v admine** — jedna stránka: kedy naposledy zbehla každá úloha, či skončila úspešne a posledná chyba.
3. **Porovnanie staníc** — vybrať 2–3 stanice a vidieť ich 24-hodinové grafy v jednom grafe.
4. **Rýchle vyhľadávanie v hlavičke** — stránka hľadania existuje, chýba pole s napovedaním priamo v menu.
5. **Filtrovanie hlásení** — podľa javu a okresu nad mapou hlásení.
6. **Jednotné prázdne a chybové stavy** — namiesto prázdnych blokov jasná hláška „dáta zo SHMÚ sú momentálne nedostupné".
7. **Vlastné náhľadové obrázky pre sociálne siete** pre hlavné stránky (radar, mapa, deti) — dnes majú všetky rovnaký spoločný obrázok.

## 3. Ďalšie návrhy (ďalšia várka)

### Používateľská skúsenosť a obsah

8. **Archív denných súhrnov a významných udalostí** — dnes zmiznú po 45 minútach. Prehľad „čo bolo dnes / tento týždeň" s mapou a filtrom podľa okresu a javu priláka návštevnosť z vyhľadávania.
9. **„Moje počasie" na úvodnej obrazovke** — jedna karta pre domovský okres: aktuálna teplota, či prší/hrmí z radaru a bleskov, aktívne hlásenia v okolí a najblišia predpoveď.
10. **Rekordy dňa na úvode** — malý pás „najteplejšie / najchladnejšie / najveternejšie práve teraz".
11. **Onboarding po registrácii** — krátky sprievodca: vyber okres, vyber obľúbené stanice, zapni upozornenia.
12. **Zdieľanie článkov a predpovedí** — tlačidlo zdieľať + obrázkový náhľad, aby odkaz na Facebooku vyzeral dobre.

### Kvalita dát a moderovanie

13. **Moderovanie hlásení priamo z mapy** — rýchle skrytie/zmazanie nesprávneho hlásenia pre admina bez nutnosti hľadať ho v zozname.
14. **Kontrola nových staníc SHMÚ** — upozornenie v admine, ak SHMÚ začne posielať novú stanicu, ktorú ešte nemáme v katalógu.
15. **Automatický výpadok dát** — banner o zastaraných meraniach aj na stránkach máp a teplôt (dnes je len na úvode).
16. **História meraní stanice** — pri každej stanici viditeľný jednoduchý graf teploty a vetra za posledných 24 hodín.

### Mobil a prístupnosť

17. **Kontrola dotykových plôch a kontrastu** — niektoré tlačidlá v mape sú príliš malé na mobil; overiť veľkosť a kontrast podľa štandardov.
18. **Skeletony namiesto prázdnych miest** pri načítaní úvodnej stránky a tabuliek staníc.
19. **PWA skratky** — na mobilnom telefóne pridať rýchle odkazy „Radar", „Blesky", „Hlásenie" priamo z domovskej obrazovky.

### SEO a nájditeľnosť

20. **Stránky „Počasie okres X"** — generovať statické stránky pre každý okres s aktuálnou predpoveďou a históriou hlásení.
21. **JSON-LD pre články a SWSkopédiu** — štruktúrované dáta pre vyhľadávače.
22. **Sitemap pre okresné stránky a deti** — rozšíriť existujúcu sitemapu.

### Komunita a monetizácia

23. **Notifikácie pre obľúbené okresy** — používateľ si vyberie tri mestá/okresy a dostane upozornenie len pre tie.
24. **Partneri a sponzori** — malý banner pre podporovateľov v pätičke, ak by si chcel pokryť náklady na prevádzku.
25. **Newsletter** — týždenný súhrn toho, čo sa udialo (najväčšie búrky, teplotné rekordy).

## 4. Čo som overil a je v poriadku

- Zber bleskov, vetra, zrážok, teplôt aj extrémov beží bez chýb.
- Automatické uverejňovanie na Facebook beží spoľahlivo (84 behov bez chyby).
- Články, predpovede a SWSkopédia majú vlastné náhľadové obrázky a popisy pre vyhľadávače.
- Priečinok `public/` je upratený (1,6 MB).

## Technické poznámky

- Bod 1a: úprava `cron.schedule` pre `hourly-facebook` na `0 4-21 * * *`.
- Bod 1b: `runJobLogged` v `src/lib/job-runs.server.ts` — `finally` vetva + timeout v `station-history-poll`.
- Bod 1c: existujúce cron úlohy `job-runs-cleanup` / `cron-history-cleanup` na 3 dni + nová na `net._http_response`.
- Bod 2.1: dve polia v profile + kontrola v `push-targeting.server.ts`.
- Bod 2.2: čítanie z `job_runs` v novej admin podstránke.

## Ďalší krok

Napíš, ktoré body chceš spraviť — urobím len tie. Môžeš ich označiť číslami alebo písmenami (napr. 1a, 2.3, 8, 17).
