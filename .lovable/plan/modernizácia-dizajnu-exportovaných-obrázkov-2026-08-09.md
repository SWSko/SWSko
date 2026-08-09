# Modernizácia dizajnu exportovaných obrázkov

Cieľ: dať PNG exportom pre Facebook (1200 × 1200) a Instagram Story (1080 × 1920) modernejší, "dark storm" vzhľad — tmavé atmosférické pozadie, čistá typografia, glassmorphism panely, prehľadnejšie dáta.

## Čo sa zmení

1. **Spoločný vizuálny základ pre všetky exporty**
   - Hlboké tmavé pozadie s vrstvenými abstraktnými „oblakmi“ — vykreslené priamo cez canvas (radial/linear gradienty, soft shapes), bez závislosti na externých fotografiách.
   - Moderná typografia: tučný nadpis SWS, čisté dátové čísla, jemné uppercase popisky.
   - Glassmorphism panely: polopriehľadné pozadie, jemný biely border, blur efekt vykreslený cez canvas (shadow + gradient overlay).

2. **Prehľad hlásení (`src/lib/report-image.ts`)**
   - Mapa okresov v strede, obklopená jemným svetlým rámom.
   - Prevládajúci jav ako výrazný badge s farbou javu.
   - Počet hlásení a rozpis podľa typu javu ako prehľadné grid karty miesto dlhého radu chipov.
   - Okresy s počtami — kompaktnejší zoznam s lepšou čitateľnosťou.
   - Pätička s kontaktom.

3. **Blesky (`src/lib/lightning-image.ts`)**
   - Rovnaký header/footer a pozadie.
   - Mapa s búrkovými bunkami zvýraznená žltou/oranžovou žiarou.
   - Súhrn buniek v čitateľnejšom zozname.

4. **Vietor (`src/lib/wind-image.ts`)**
   - Rovnaký header/footer a pozadie.
   - Mapa s nárazmi vetra farebne podľa intenzity.
   - Top stanice v kartách s hodnotami.

5. **Instagram Story (`src/lib/social-image.ts`)**
   - Vertikálny layout: branded hlavička, štvorcová grafika na plnú šírku, branded pätička.
   - Ladí s Facebook verziou, ale využíva vertikálny priestor.

## Čo sa nemení

- Rovnaké dáta a texty v slovenčine.
- Rovnaké rozmery: 1200 × 1200 (FB) a 1080 × 1920 (Story).
- Rovnaké farby javov z `src/lib/jav-style.ts`.
- Logo sa načítava z existujúceho assetu.
- Žiadne zmeny v databáze, RLS ani serverových funkciách; export zostáva čisto klientský.

## Technické riešenie

- Refaktoring `src/lib/report-image.ts` — pridať pomocné funkcie na kreslenie pozadia, panelov, typografie a kariet, ktoré potom zdieľajú `lightning-image.ts` a `wind-image.ts`.
- Aktualizovať `src/lib/social-image.ts` — nový Story layout s rovnakým vizuálnym jazykom.
- Upraviť exportné komponenty (`ReportsImageExport`, `LightningImageExport`, `WindImageExport`) — len nadpisy dialógov, žiadna zmena logiky.
- Prípadne pridať nové pomocné funkcie do `src/lib/report-image.ts` na generovanie abstraktných cloud tvarov.

## Overenie

- Vizuálna kontrola náhľadu v prehliadači po kliknutí „Stiahnuť obrázok".
- Skontrolovať, že FB export má 1200 × 1200 a Story 1080 × 1920.
- Skontrolovať čitateľnosť textu a kontrast farieb.
- Uistiť sa, že všetky tri typy exportov (hlásenia, blesky, vietor) zdieľajú rovnaký moderný základ.
