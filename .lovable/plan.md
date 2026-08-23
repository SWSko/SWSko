# Čo by som na webe vylepšil

Návrhy zoradené podľa prínosu. Vyber si, čo ideme robiť — nemusí to byť všetko.

## 1. Spoľahlivosť automatiky (najvyššia priorita)

- **Prehľad zdravia v admine** — jedna stránka: kedy naposledy zbehla každá automatická úloha (hlásenia, blesky, vietor, teploty, FB, čistenie), či skončila úspešne a posledná chyba. Dnes to musíš zisťovať cez chat.
- **Upozornenie pri zlyhaní** — ak niektorá úloha zlyhá 2× po sebe, príde ti notifikácia (zvonček alebo e-mail), aby si sa o výpadku nedozvedel až podľa chýbajúceho príspevku na FB.
- **Automatický retry** — ak zverejnenie na FB alebo render obrázka zlyhá, skúsi sa o pár minút znova, namiesto vynechania celého slotu.

## 2. Zážitok návštevníka

- **Jedna mapa s prepínačom vrstiev** — radar, blesky, zrážky, vietor a hlásenia sú dnes samostatné stránky s vlastným ovládaním. Spoločný rám s prepínačom = menej klikania, jednotné ovládanie a rýchlejšie prepínanie.
- **Skeletony a jednotné prázdne/chybové stavy** — namiesto prázdnych blokov jasné „dáta zo SHMÚ sú momentálne nedostupné“ / „žiadne hlásenia“.
- **Banner o zastaraných dátach aj mimo úvodu** — dnes je len na hlavnej stránke; na mapách a teplotách chýba.
- **Rýchle vyhľadávanie v hlavičke** — stránka `/hladanie` existuje, ale chýba pole s napovedaním priamo v menu.

## 3. Obsah, ktorý priláka návštevnosť

- **OG obrázky a JSON-LD** pre články, predpovede a SWSkopédiu — odkazy zdieľané na FB dnes nemajú pekný náhľad a Google nevidí štruktúru.
- **Rekordy a rebríčky** — pás na úvode „najteplejšie / najchladnejšie / najveternejšie práve teraz“ a mesačné rekordy na stránke počasia.
- **Porovnanie staníc** — vybrať 2–3 stanice a vidieť ich 24 h grafy v jednom grafe.

## 4. Drobnosti, ktoré potešia

- **Tiché hodiny pre push** — v noci žiadne upozornenia okrem najvyššieho stupňa.
- **Moderovanie hlásení priamo z mapy** — rýchle skrytie/zmazanie nesprávneho hlásenia bez chodenia do admina.
- **Mobilná kontrola** — veľkosti dotykových plôch, čitateľnosť máp a tabuliek na malom displeji.

## Odporúčané poradie

1. Prehľad zdravia automatiky + upozornenie pri zlyhaní
2. Jednotné prázdne/chybové stavy + skeletony + banner o starých dátach
3. OG obrázky a JSON-LD
4. Jedna mapa s prepínačom vrstiev
5. Tiché hodiny a moderovanie z mapy

## Technické poznámky

- Zdravie automatiky: čítanie z tabuľky `job_runs` (už ju plnia hooky v `src/routes/api/public/hooks/*`) + agregácia posledného behu na úlohu.
- Retry: opakovanie v hooku s krátkym odstupom a záznamom pokusu do `job_runs`.
- Mapy: spoločný layout so `search`-param vrstvou, existujúce komponenty (`RadarMap`, `LightningMap`, `PrecipMap`, `WindMap`, `ReportsMap`) lazy; staré routy ostanú ako presmerovania.
- Stavy: existujúce `DataState.tsx` a `StaleDataNotice.tsx` použiť naprieč mapami a tabuľkami.
- OG: absolútna URL obrázka článku do `head()` danej routy.
