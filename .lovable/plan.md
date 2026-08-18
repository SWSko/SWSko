# Tu a teraz — situácia podľa GPS

Tlačidlo na úvodnej stránke, ktoré po povolení polohy ukáže, čo sa deje presne okolo používateľa.

## Ako to bude fungovať

1. Nad panelom "Moje počasie" pribudne výrazné tlačidlo **„Tu a teraz“** (dostupné aj neprihláseným).
2. Po kliknutí si prehliadač vypýta polohu. Ak ju používateľ nepovolí, zobrazí sa vysvetlenie a možnosť skúsiť znova.
3. Otvorí sa karta s výsledkom:
   - **Kde som** — najbližšia obec a okres.
   - **Teplota** — z najbližšej meteostanice (s odstupom v km a časom merania).
   - **Vietor** — priemer a nárazy z **dvoch najbližších staníc** (km/h).
   - **Hlásenia v okolí 100 km** — zoznam zoradený podľa vzdialenosti, s javom, miestom, vzdialenosťou a smerom (napr. „Búrka — 42 km juhozápadne, Levice“).
   - **Zrážky a búrky okolo teba** — vety typu „20 km severne od teba sú zrážky“ / „50 km južne je búrka“, odvodené z radaru SHMÚ (zrážkové polia) a z bleskov za posledných 15 minút.
4. Tlačidlo „Obnoviť“ na prepočítanie; údaje sa nekešujú dlhšie ako 5 minút.

## Detaily zobrazovania

- Vzdialenosť sa zaokrúhľuje na 5 km, smer na 8 svetových strán (S, SV, V, JV, J, JZ, Z, SZ).
- Ak v okolí nič nie je, ukáže sa pokojný stav: „V okruhu 100 km nemáme žiadne aktívne hlásenia.“
- Poloha sa nikam neukladá ani neposiela do databázy — použije sa len na výpočet a zahodí sa.
- Prahy: zrážky do 100 km z radarových buniek, búrky z bleskových zhlukov do 150 km (blesky sú dôležitejšie na väčšiu vzdialenosť).

## Technické poznámky

- Nová serverová funkcia `src/lib/here-now.functions.ts` (`getHereNow`), vstup `{ lat, lon }` validovaný cez zod, obmedzený na okolie SR.
- Znovu použije existujúce zdroje: `fetchShmuReadings` (teplota/vietor/nárazy), tabuľky `reports` a `lightning_strikes`, radarové bunky z `precip.server.ts`, obce z `obce.server.ts` pre názov najbližšej lokality.
- Nový komponent `src/components/HereNow.tsx` (tlačidlo + karta), zapojený v `src/routes/index.tsx` nad `HomeMyWeather`, načítaný až po interakcii (žiadne spomalenie úvodnej stránky).
- Geolokácia cez `navigator.geolocation` v `useEffect`/handleri, výpočty vzdialeností existujúcim haversine helperom v `geo-utils.ts`.
