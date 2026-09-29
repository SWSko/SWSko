# Návrh predpovede po oblastiach (AI v admine)

V editore predpovede (Administrácia → Predpovede → nová/úprava) pribudne tlačidlo **„Vygenerovať návrh po oblastiach"**. Vytvorí odborný text na **dnes a zajtra** pre našich 19 oblastí (Záhorie, Podunajská nížina, Považie, Ponitrie, horná Nitra, Kysuce, Orava, Turiec, Liptov, Pohronie, Horehronie, Tekov a Hont, Novohrad, Gemer, Spiš, Šariš, Zemplín, Košická kotlina, Bratislava a okolie) + samostatne Tatry/hory. Text sa vloží do poľa obsahu — ty ho skontroluješ, upravíš a zverejníš ako doteraz. Nič sa nezverejní samo.

## Z čoho bude vychádzať

1. **Vysokorozlišovacie modely (cca 2 km)** — ICON-D2 (2,2 km), AROME (Météo-France, 1,3 km), HARMONIE (KNMI); ako pozadie ECMWF a ICON-EU. Pre každú oblasť 1–2 reprezentatívne body (nížina aj horský bod, napr. Lomnický štít pre Tatry, Chopok pre Nízke Tatry). Po hodinách: teplota, zrážky, oblačnosť, vietor/nárazy, CAPE, výška nulovej izotermy, hmla (vlhkosť + slabý vietor).
2. **Sondáže** — posledné merania Viedeň, Prostějov, Budapešť (už ich máme v admine): CAPE, strih vetra, inverzie, vlhkosť.
3. **Aktuálny stav** — naše stanice SHMÚ (teploty, vietor, dohľadnosť) ako kontrola, čo sa deje teraz.
4. **Odborné pravidlá o Slovensku** zapísané pre AI: inverzie a hmly v kotlinách (Orava, Liptov, Spiš, Zemplín, Podunajsko v jeseni/zime), fén a padavé vetry na záveternej strane Tatier a Nízkych Tatier, severné prúdenie = oblačnosť a zrážky na návetrí (Kysuce, Orava), búrky najprv nad horami a potom posun na nížiny, Záhorie/Bratislava pod Malými Karpatmi, rozdiel teplôt nížina vs. kotliny v noci, výškový gradient pre Tatry.

## Ako bude vyzerať text

- Krátky úvod o synoptickej situácii (čo rozhoduje o počasí).
- **Dnes** a **Zajtra** — pri každej oblasti 1–3 vety: obloha, zrážky, teploty (min/max), vietor, prípadné riziká (búrky, hmla, mráz, silný vietor).
- Samostatný odsek **Hory / Tatry** (hrebene, nulová izoterma, vietor).
- Na konci krátka poznámka o neistote, ak sa modely rozchádzajú.
- Oblasti s rovnakým počasím sa môžu zlúčiť, aby text nebol zbytočne dlhý.

## Technické detaily

- Nová serverová funkcia `generateRegionalForecast` (iba admin/moderátor, overenie roly cez `has_role`) v `src/lib/regional-forecast.functions.ts`; zber dát v `regional-forecast.server.ts`.
- Dáta modelov z Open-Meteo (`icon_d2`, `meteofrance_arome_france_hd`, `knmi_harmonie_arome_europe`, `ecmwf_ifs025`, `icon_eu`) — jedna hromadná požiadavka pre všetky body, hodinové premenné zhrnuté na denné/poldenné súhrny, aby vstup pre AI bol malý.
- Sondáže z existujúceho `sounding.functions`/`sounding-analysis` (indexy), stanice z `shmu-current.server.ts`.
- Body oblastí + orografické pravidlá v novom súbore `src/lib/sk-forecast-regions.ts` (napojené na `sk-regions.ts`).
- AI cez Lovable AI (model `openai/gpt-6-astra`, reasoning medium, streamovanie na serveri), výstup prostý text v slovenčine. Chyby (kredity 402, limit 429) sa zobrazia v editore zrozumiteľnou hláškou.
- UI: tlačidlo v `admin.predpovede.$id.tsx` nad obsahom, stav „Generujem… (cca 30–60 s)", ak je obsah neprázdny, pýta potvrdenie prepísania. Zobrazí aj čas behu modelov, z ktorých vychádzal.
- Každé generovanie míňa AI kredity (odhad pár centov za návrh).

## Overenie

- Vygenerovať návrh v admine a skontrolovať, že obsahuje všetky oblasti, dnes aj zajtra, a čísla sedia s dátami modelov.
- bunx tsgo bez chýb.
