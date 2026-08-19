# Marketingový obrázok pre sociálne siete

## Cieľ

Vytvoriť jednorazový vizuálny materiál pre Facebook (1200 × 1200 px) a Instagram Story (1080 × 1920 px), ktorý stručne predstaví Severe Weather Slovakia a najdôležitejšie funkcie apky.

## Čo na obrázku zobrazíme

Vyzdvihneme 4 hlavné funkcie podľa používateľovho výberu:

1. **Mapa hlásení** — komunitné hlásenia počasia na mape okresov Slovenska.
2. **Blesky** — real-time sledovanie výbojov nad Slovenskom.
3. **Tu a teraz** — aktuálna situácia podľa GPS: teplota, vietor, blízke búrky/zrážky.
4. **Vietor a nárazy vetra** — veterná mapa a extrémne nárazy zo staníc.

Diskusia sa na obrázku neobjaví.

## Vizuálny smer

- Farby a štýl vychádzajú z aktuálnej webovej apky: svetlá "studená oceľová" téma, primárna modrá `#0f6ea8`, pozadie `#eef3f8`.
- Hlavný nadpis: **Severe Weather Slovakia**.
- Podnadpis: krátke, jasné heslo o tom, čo apka ponúka (napr. "Počasie, radar a komunitné hlásenia zo Slovenska na jednom mieste").
- 4 ikonické karty / vizuálne bloky, každý reprezentujúci jednu funkciu, s ikonou, nadpisom a jedným riadkom popisu.
- V pozadí abstraktná mapa Slovenska alebo jemný radarový/veterný vizuál, ktorý ladí s farbami apky.
- Vodoznak / URL: swsko.sk v spodnej časti.

## Formáty

1. **Facebook príspevok** — 1200 × 1200 px, štvorcový, čitateľný na mobile aj desktopu.
2. **Instagram Story** — 1080 × 1920 px, vertikálny, informácie umiestnené tak, aby neprekrývali horné/spodné UI prvky Instagramu.

## Technické riešenie

- Použijem `imagegen--generate_image` na vygenerovanie oboch formátov podľa promptu, ktorý vychádza z brandu a funkcí apky.
- Alternatívne, ak generovaná AI grafika nezachytí detaily presne, môžem skombinovať generované pozadie s textom vykresleným cez canvas (Python + PIL) pre plnú kontrolu nad typografiou.
- Výsledné PNG uložím do `/mnt/documents/` a pridám `<presentation-artifact>` tag na stiahnutie.

## Overenie

- Skontrolujem, že text je čitateľný, nadpisy neprekrývajú prvky, farby zodpovedajú brandu a dôležité informácie sú v bezpečnej zóne (najmä pre Story).
- Použijem QA kontrolu vizuálu — žiadne orezané okraje, dobrý kontrast, vyvážená kompozícia.
