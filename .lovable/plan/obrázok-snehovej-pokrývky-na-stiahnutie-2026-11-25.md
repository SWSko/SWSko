# Obrázok snehovej pokrývky na stiahnutie

## Čo pribudne

Na stránke **Snehová pokrývka** (`/snehova-pokryvka`) pribudne tlačidlo **„Obrázok: snehová pokrývka"**.
Otvorí náhľad a umožní stiahnuť grafiku v rovnakých dvoch formátoch ako ostatné mapy:

- **Facebook 1200 × 1200**
- **Instagram Story 1080 × 1920**

## Čo bude na obrázku

- hlavička s logom SWS, dátum a čas
- nadpis „SNEHOVÁ POKRÝVKA NA SLOVENSKU" + počet hlásení, najviac snehu a lokalita
- mapa okresov: okresy sú vyfarbené podľa najvyššej nahlásenej výšky snehu v okrese
- body hlásení s výškou v cm (prekrývajúce sa popisky sa vynechajú, aby bolo vidno čo najviac staníc)
- vodorovná farebná stupnica (rovnaké farby ako na mape: 0, 1, 5, 10, 20, 40, 70, 100 cm)
- **TOP 5** miest s najvyšším snehom — „lokalita, okres X" + výška v cm
- pätička s odkazom swsko.sk a údajom o zdroji (hlásenia ľudí)

## Detaily

- Obrázok sa vyrába z hlásení, ktoré sú práve na mape — žiadne nové dáta ani tabuľky.
- Rešpektuje prepínač **Body / Plocha**: pri zapnutej ploche sa vykreslí súvislá snehová plocha (rovnako ako pri teplotách).
- Tmavý dizajn a farebné tokeny ostávajú bez zmeny; farby snehu sa nikde inde nemenia.
- Snehové hlásenia sa nijak nemenia ani nemažú.

## Súbory

- `src/lib/snow-image-common.ts` — čistá logika: agregácia po okresoch, stupnica, karty (s testom)
- `src/lib/snow-image.ts` — Facebook obrázok 1200 × 1200
- `src/lib/snow-image-story.ts` — Instagram Story 1080 × 1920
- `src/components/SnowImageExport.tsx` — tlačidlo, náhľad, sťahovanie
- `src/routes/snehova-pokryvka.tsx` — napojenie tlačidla
- `src/lib/snow-image-common.test.ts` — test agregácie a stupnice
