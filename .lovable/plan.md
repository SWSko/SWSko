# Čo webu chýba oproti najlepším meteo stránkam

Overil som, čo dnes máme: aktuálne merania SHMÚ, radar + oblačnosť, blesky, vietor, hlásenia, predpovede od adminov, aktuality, encyklopédia, diskusia, notifikácie a profil s obľúbenými stanicami.

Čo majú imeteo/meteoblue/windy a my nie: **predpoveď pre konkrétnu obec, oficiálne výstrahy a stránky pre mestá** — presne to, čo ľudia najviac hľadajú v Googli.

## Fáza 1 — najväčší efekt (odporúčam)

**1. Predpoveď pre moju obec**
Zadám obec (alebo použije moju polohu) a uvidím:
- hodinovú predpoveď na 48 hodín (teplota, zrážky, vietor, oblačnosť, pocitová teplota),
- 7-dňovú predpoveď v prehľadných kartách,
- východ/západ slnka, UV index, tlak, vlhkosť.
Zdroj: bezplatný model Open-Meteo (ICON/AROME), bez API kľúča a bez nákladov.

**2. Stránky miest — `/pocasie/bratislava`, `/pocasie/kosice`, …**
Samostatná stránka pre každé okresné mesto s predpoveďou, najbližšou meteostanicou a hláseniami z okolia. Toto je hlavný zdroj návštevnosti z Googlu u konkurencie — dnes ho nemáme vôbec.

**3. Oficiálne výstrahy SHMÚ / Meteoalarm**
Farebné výstrahy (vietor, búrky, dážď, teplota) na úvodnej stránke a mapa okresov s ich úrovňou. Doplní naše komunitné hlásenia o oficiálny zdroj + push notifikácia pre môj okres.

**4. „Kedy začne pršať?“**
Krátka veta nad radarom typu „Zrážky do 25 minút“ pre moju polohu, počítaná z radarových snímok, ktoré už sťahujeme.

## Fáza 2 — komunita a vzhľad

**5. Rebríček prispievateľov** — kto poslal najviac hlásení za mesiac, odznaky, profil používateľa. Zvyšuje počet hlásení.

**6. Vyhľadávanie na webe** — jedno pole pre obce, články aj encyklopédiu.

**7. Archív a rekordy** — „najteplejšie/najchladnejšie miesto dňa“ ukladáme už dnes; pridám prehľad za mesiac a graf posledných 30 dní.

**8. Vyhladenie dizajnu** — jednotné karty, väčší dôraz na hlavné číslo (teplota), rýchlejšie prvé načítanie, lepší mobil.

## Fáza 3 — dosah

**9. SEO** — štruktúrované dáta pre predpovede a články, sitemap, popisky pre každú stránku miest.
**10. RSS a embed widget** — malý widget s teplotou/výstrahou, ktorý si iné weby vložia (spätné odkazy).
**11. Zdieľanie na FB/IG priamo z predpovede** — rovnaký export obrázka ako pri hláseniach.

## Technické detaily

- Predpovede: nový `src/lib/forecast-model.functions.ts` volajúci Open-Meteo cez server function so serverovou cache (30 min) — externé volania nezaťažia limity.
- Mestské stránky: `src/routes/pocasie.$mesto.tsx` s loaderom a `head()` (title/description/og) pre každé mesto; zoznam obcí máme už v projekte.
- Výstrahy: poller `src/routes/api/public/hooks/warnings-poll.ts` + tabuľka `weather_warnings` (okres, typ, úroveň, platnosť) s pg_cron každých 10 minút; UI číta z databázy, notifikácie využijú existujúci push systém a mapu susedných okresov.
- Nowcast zrážok: výpočet z RainViewer snímok na klientovi, bez nového backendu.
- Bez zmeny existujúcich funkcií; všetko pribúda vedľa.
