# Predpoveď na 3 dni pre každý okres — porovnanie modelov

Áno, k modelom sa vieme dostať. Použijeme Open-Meteo, ktoré ponúka viacero svetových predpovedných modelov zadarmo a bez API kľúča (ICON-D2 / ICON-EU od DWD, ECMWF IFS, GFS od NOAA, AROME / ARPEGE od Météo-France, UKMO). Presne to umožní zobraziť „čo hovorí ktorý model“ pre daný okres.

## Čo pribudne

Nová podstránka **/predpoved-okres** (v menu pri Predpovediach):

1. **Výber okresu** — klik do mapy Slovenska (rovnaká mapa okresov, akú už používame pri hláseniach a bleskoch) alebo výber zo zoznamu. Ak má používateľ v profile domovský okres, predvyplní sa.
2. **Prehľad 3 dní** — pre vybraný okres tri karty (dnes / zajtra / pozajtra), v každej:
   - max. a min. teplota,
   - šanca na zrážky (%) a očakávaný úhrn,
   - šanca na búrky (odvodená z CAPE + zrážok modelu),
   - vietor: priemerná sila a najsilnejší náraz.
   Zobrazená hodnota je zhoda modelov (medián) + rozptyl „od–do“, aby bolo vidieť, či sa modely zhodujú.
3. **Porovnanie modelov** — pod prehľadom tabuľka: riadok = model, stĺpce = tri dni s tými istými veličinami. Takto vidno, ktorý model je „teplejší“ alebo „búrkovejší“.
4. **Zdieľanie** — bežné share tlačidlá ako na ostatných stránkach a vlastné SEO metadáta.

Ak máš záujem, viem neskôr doplniť aj obrázkový export pre Facebook v rovnakom štýle ako ostatné.

## Ako to bude fungovať technicky

- Súradnice okresu berieme ako ťažisko polygónu z už existujúceho `public/data/sk-districts.geojson` (rovnaká logika ako `okresCenter` v `my-weather.functions.ts`), predpočítané do statickej tabuľky okres → lat/lon, aby sa geojson nemusel načítavať pri každom dopyte.
- Nová serverová funkcia `src/lib/district-forecast.functions.ts` volá Open-Meteo `forecast` endpoint s parametrom `models=` (zoznam modelov) a dennými premennými `temperature_2m_max/min`, `precipitation_probability_max`, `precipitation_sum`, `wind_speed_10m_max`, `wind_gusts_10m_max` plus hodinovým `cape` na odhad búrok. Časové pásmo `Europe/Bratislava`.
- Výsledok sa cachuje cez existujúci `server-cache` na 30 minút na okres + `Cache-Control` hlavičky, takže opakované kliky nezaťažujú ani nás, ani zdroj. Bez databázy — dáta sa nikam neukladajú.
- Načítanie cez route loader + `useSuspenseQuery`, teda rovnaký vzor ako zvyšok webu.
- Šanca na búrku: kombinácia denného maxima CAPE a zrážok daného modelu, prevedená na štyri stupne (žiadna / nízka / stredná / vysoká), aby to bolo zrozumiteľné a nie surové čísla.

## Poznámka

Open-Meteo je zadarmo pre nekomerčné použitie s limitom cca 10 000 dopytov denne — s 30-minútovým cachovaním na okres to bohato stačí aj pri vysokej návštevnosti.
