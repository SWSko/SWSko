# Prečo o 8:00 nevyšli nočné minimá

## Čo sa naozaj stalo

Úloha sa spustila správne — o 08:05 miestneho času (06:05 UTC) plánovač zavolal hook `night-min-facebook`. V zázname behov úloh je ale chyba:

```text
No such module "wasm/resvg-dd4dd8881e2df4e6.wasm".
```

Takže nešlo o Facebook, ani o dáta zo staníc. Zlyhalo vykreslenie obrázka (mapy s teplotami) na ostrom serveri: knižnica na prevod SVG → PNG má svoj „motor" v samostatnom WASM súbore a ten sa v nasadenom prostredí nedá načítať — pri zostavení sa z neho stane príloha, ktorú server pri behu nevie nájsť. Rovnaká príčina stála aj za tým, že predtým nevyšli denné maximá.

## Návrh opravy

Prestať sa spoliehať na to, že sa WASM súbor prilepí k zostavenému kódu. Namiesto toho ho načítať za behu — presne tak, ako to už robíme s fontami Inter.

1. Súbor `resvg.wasm` (z už nainštalovanej knižnice) uložiť medzi verejné súbory webu, aby mal stabilnú adresu na našej doméne.
2. `src/lib/svg-render.server.ts` prepnúť na runtime inicializáciu: raz načítať WASM z tejto adresy, uložiť do pamäte a ďalej používať rovnako ako doteraz. Rozhranie `svgToPng(svg, width)` sa nemení, takže denné maximá aj nočné minimá ostávajú bez zmeny.
3. Do behu úlohy pridať zrozumiteľnejší text chyby, aby bolo v admine hneď vidieť, či zlyhal obrázok, dáta, alebo Facebook.

## Overenie

- Lokálne spustenie renderu (kontrola, že vznikne platné PNG).
- Ručné zavolanie hooku s prepínačom „len vygenerovať, neposielať na FB", aby sme si potvrdili funkčnosť bez ďalšieho príspevku na stránke.
- Nočné minimá dnes už neposielame na Facebook — dal si ich ručne.

## Technické detaily

- Chybný riadok v `job_runs`: 2026-08-15 06:05:01 UTC, job `night-min-facebook`, `ok=false`.
- Knižnica: `@cf-wasm/resvg` 0.4.0, workerd build importuje `./lib/resvg.wasm` ako modul.
- Riešenie: použiť variant `@cf-wasm/resvg/others` + `initWasm(bytes)` s bajtmi načítanými cez `fetch` z `/wasm/resvg.wasm` na vlastnom origine (fallback na jsDelivr).
- Zmena sa na produkcii prejaví až po zverejnení novej verzie (Publish).
