# Nový dizajn stiahnuteľných obrázkov

Cieľ: obrázky, ktoré vyzerajú ako moderná meteo-grafika — silueta oblakov v pozadí, logo SWS v rohu, veľká čitateľná mapa, na prvý pohľad jasné, kde sú búrky.

## Vizuálny smer

Pozadie: skutočná silueta oblakov kreslená na canvase — vrstvy prekrývajúcich sa mäkkých kupovitých tvarov (nie len rozmazané kruhy), tmavá modro-oceľová paleta, jemné presvetlenie zhora ako od bleskov. Pod mapou tmavší závoj, aby mapa vystúpila dopredu.

Logo: SWS logo v ľavom hornom rohu ako značka (menšie, čisté), názov len ako jemný podpis. V pravom dolnom rohu drobný vodoznak `swsko.sk`.

Hlavný prvok: mapa Slovenska zaberá výrazne viac plochy než dnes. Okresy s hláseniami sa vyfarbia farbou javu, okresy bez hlásení sú takmer neviditeľné (tmavé, tenké biele obrysy). Okolo aktívnych okresov jemná žiara farbou javu, aby bolo na prvý pohľad vidno, kde sa deje búrka.

Nad mapou: jeden veľký nadpis typu „BÚRKY — 7 hlásení“ s farebným bodom javu, pod ním čas a dátum. Žiadne dlhé odseky.

Pod mapou: kompaktný riadok farebnej legendy (jav = farba, počet) a jeden riadok s najaktívnejšími okresmi. Menej panelov, viac vzduchu.

## Rozsah

- Hlásenia (FB 1200x1200 aj IG Story 1080x1920)
- Blesky
- Vietor

Všetky tri zdieľajú rovnaký vizuálny základ, líšia sa len obsahom mapy a štatistík.

## Technická časť

- `src/lib/report-image.ts`: prepísať `drawAtmosphericBackground` na kreslenie siluety oblakov (vrstvené bézierové tvary s gradientom), pridať `drawBrandMark` (logo v rohu) a žiaru okolo aktívnych okresov; zväčšiť `mapBox`, zjednodušiť spodnú časť na legendu + okresy.
- `src/lib/social-image.ts`: rovnaké pozadie vo vertikálnej kompozícii 1080x1920, mapa v strede, nadpis hore, legenda dole.
- `src/lib/lightning-image.ts` a `src/lib/wind-image.ts`: prepnúť na nové zdieľané helpery, aby boli konzistentné.
- Bez zmien v databáze či serverovej logike, ide len o vykresľovanie.

## Overenie

Vygenerujem testovacie obrázky (hlásenia, blesky, vietor, IG Story) so vzorovými dátami priamo v prehliadači a vizuálne skontrolujem, že nič nepretína okraje a mapa je čitateľná.