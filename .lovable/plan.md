# Hmla na Slovensku — rozpoznanie a zobrazenie

## Čo sa dá zistiť už teraz

SHMÚ v minútových dátach zverejňuje pri 35 staniciach priamo **dohľadnosť** (v metroch) a **stav počasia**, pri všetkých ~95 staniciach relatívnu vlhkosť, teplotu a vietor. To stačí na spoľahlivé určenie hmly.

Aktuálne (08:50) by som vyznačil:

- **Senica** — dohľadnosť 340 m, vlhkosť 99 %, bezvetrie → silná hmla (Záhorie)
- **Liesek** — dohľadnosť 1 440 m, vlhkosť 99 % → hmla / hmlisto (Orava)
- **Trenčín** — dohľadnosť 2 210 m → mierne hmlisto (Považie)
- Pravdepodobná hmla bez merania dohľadnosti (vlhkosť ≥ 97 % a bezvetrie): Holíč, Myjava, Moravský Svätý Ján, Beluša, Oravský Podzámok, Ratková, Orechová

Teda dnes ráno: Záhorie, Myjavsko–Považie, Orava, miestami kotliny Gemera a Zemplína.

## Čo navrhujem doplniť

1. **Vyhodnocovanie hmly** — nová serverová logika, ktorá z posledných meraní určí pre každú stanicu stupeň:
   - silná hmla: dohľadnosť < 500 m
   - hmla: < 1 000 m
   - hmlisto: < 4 000 m
   - pravdepodobná hmla (bez senzora): vlhkosť ≥ 97 %, vietor ≤ 1,5 m/s, bez zrážok — označené ako odhad
2. **Mapová vrstva „Hmla"** — na mape počasia SK (a v konzole /mapa) sivo-modré body/plochy so štítkom dohľadnosti v metroch, popup s názvom stanice, dohľadnosťou, vlhkosťou a časom merania; odhady odlíšené prerušovaným okrajom.
3. **Panel pod mapou** — zoznam staníc s najnižšou dohľadnosťou a krátke zhrnutie oblastí.
4. **Automatické hlásenie „Hmla"** (voliteľné, v rovnakom režime ako mráz/horúčava) — keď aspoň jedna stanica v okrese klesne pod 500 m; s odstupom, aby sa nespamovalo.

## Technické detaily

- `src/lib/shmu-current.server.ts`: doplniť do `ShmuRow` polia `dohl` a `stav_poc` a preniesť ich do `StationReading` (`visibility`, `weatherCode`); typ v `station-types.ts`.
- Nový `src/lib/fog.ts` s prahmi a funkciou `fogLevel(reading)` → `"strong" | "fog" | "mist" | "likely" | "none"`, a `src/lib/fog.functions.ts` (`listFog`, GET, cache 60 s) postavená nad existujúcim čítaním SHMÚ.
- `FogMap`/vrstva podľa vzoru `WindMap.tsx` (Marker + `L.divIcon`, zoom-based redenzita, Popup) a kľúč `hmla` v `src/components/mapa/layer-keys.ts` + `layers.tsx`.
- i18n kľúče (SK/EN/DE) pre názov vrstvy, legendu a texty panelu.
- Ostatné krajiny: CZ/AT/PL/HU zdroje dohľadnosť neposkytujú rovnako — tam by fungoval len odhad z vlhkosti; navrhujem začať Slovenskom.

## Otvorené rozhodnutie

Automatické hlásenia hmly zapnúť hneď, alebo najprv len mapová vrstva? Plán obsahuje hlásenia ako bod 4 — dá sa vynechať.
