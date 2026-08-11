# Jemné pruhovanie okresov s viacerými javmi

Keď je v jednom okrese viac typov javov (napr. Piešťany: Búrka + Dážď + Silný vietor), dnes sa zobrazí len farba a emoji najnovšieho hlásenia. Po zmene bude okres vyfarbený dominantným javom a jemné tenké pruhy naznačia ostatné prítomné javy.

## Čo sa zmení

**Mapa hlásení na webe (aj na úvodnej obrazovke)**
- Výplň okresu: podklad = farba dominantného javu (najviac hlásení, pri zhode najnovší), cez to tenké priesvitné diagonálne pruhy vo farbách ostatných javov.
- Okres s jediným javom vyzerá presne ako dnes (žiadne pruhy).
- Značka klastra: až 3 emoji vedľa seba podľa prítomných javov (⛈️🌧️🌬️) plus odznak s počtom hlásení; pri viac ako 3 javoch sa pridá „+n".
- Detailný panel po kliknutí: hore malý zoznam javov v okrese s počtami, pod ním existujúci zoznam hlásení.

**Export obrázka (Facebook aj Instagram Story)**
- Rovnaké jemné pruhovanie okresov ako na webe, aby grafika sedela s mapou.

## Technické poznámky

- `src/lib/jav-style.ts`: nová pomocná funkcia na zoradenie javov v okrese podľa počtu a určenie dominantného.
- `src/components/ReportsMap.tsx`: pruhy ako SVG `<pattern>` definované raz v kontajneri mapy, priradené vrstve cez `fillColor: url(#jav-...)`; patterny sa generujú dynamicky pre každú kombináciu javov.
- `src/lib/report-image.ts`: pruhy na canvase cez `createPattern` z off-screen canvasu (rotácia 45°, rozostup ~18 px, priesvitnosť ~0,5), len pre okresy s viac ako jedným javom.
- `clusterIcon`: viac emoji v jednej značke namiesto jedného.
- Bez zmien v databáze a serverovej logike.