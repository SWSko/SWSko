# Automatické sledovanie vetra zo SHMÚ

Rovnaký princíp ako pri bleskoch: server pravidelne číta merania, ukladá nárazy vetra, vyznačí ich na mape a pri prekročení prahu pošle upozornenie a flash správu.

## Prahy

| Náraz vetra | Čo sa stane |
|---|---|
| 15–19,9 m/s (54–71 km/h) | Automatické hlásenie „Silný vietor“ na mape hlásení + bod na mape vetra. Bez flash a bez pushu. |
| 20–24,9 m/s (72–89 km/h) | Hlásenie + flash news (upozornenie, žlté) + push upozornenie |
| ≥ 25 m/s (90 km/h) | Hlásenie + flash news (nebezpečenstvo, červené) + push upozornenie |

Rýchlosti sa všade zobrazujú v km/h (napr. „Silný vietor v okrese Senica — nárazy 97 km/h, stanica Kuchyňa“). Autor záznamov je „SWS“, rovnako ako pri búrkach.

## Čo vznikne

**Databáza**
- Nová tabuľka `wind_gusts`: stanica, súradnice, okres, náraz (m/s), čas merania, `dedup_key` (stanica + minúta) proti duplicitám. Verejné čítanie, zápis len serverom.
- Automatické hlásenia dostanú vlastný kľúč, aby z tej istej stanice nevznikalo hlásenie každých 5 minút (jedno za 45 minút na okres, ako pri búrkach).
- Staré záznamy sa mažú spolu s ostatným upratovaním (uchová sa posledných ~6 hodín).

**Server**
- Nový endpoint `/api/public/hooks/wind-poll`, ktorý načíta posledné 1-minútové merania SHMÚ (pole nárazov vetra), uloží nárazy nad 15 m/s a vyhodnotí prahy. Naplánuje sa každých 5 minút rovnako ako poller bleskov.
- Okres sa určí zo súradníc stanice tou istou funkciou ako pri bleskoch, takže push cieli na domovský okres aj susedné okresy podľa nastavení v profile.

**Mapa a stránky**
- Automatické hlásenia „Silný vietor“ sa objavia na existujúcej mape hlásení (ikona vetra už v systéme existuje) aj v exporte obrázka.
- Nová stránka `/vietor`: mapa Slovenska s krúžkami pri staniciach, ktoré namerali nárazy — veľkosť a farba podľa sily, zoznam najsilnejších nárazov za poslednú hodinu a pre adminov tlačidlo na stiahnutie obrázka pre Facebook (rovnaký formát ako blesky).
- Odkaz na `/vietor` v navigácii a doplnenie sekcie do „Návod na použitie“.

**Profil**
- Prepínač „Silný vietor“ medzi notifikáciami, aby si používateľ mohol vetrové upozornenia vypnúť samostatne.

## Technické poznámky

- Poller využije existujúci parsing SHMÚ (`vie_max_rych` už čítame ako `gust`) presunutý do server-only helpera, aby ho vedel volať aj hook.
- Detekcia bude v `src/lib/wind.server.ts` podľa vzoru `detectStorms`: upsert hlásenia s `auto_key`, vloženie flash news s expiráciou 45 min, zápis do zvončeka a cielený push cez `selectSubscribers` s novým druhom `wind`.
- Prahy budú konštanty v `src/lib/wind-constants.ts`, aby sa dali ľahko upraviť.