# „Moje počasie“ — osobný prehľad pre domovský okres

Prihlásený používateľ má v profile okres bydliska, ale na úvodnej stránke z neho zatiaľ nemá nič. Pridáme jeden panel hneď pod flash news, ktorý na prvý pohľad povie: čo sa práve deje u mňa.

Návrh po bodoch — schváľ celé, alebo napíš, ktoré body vyhodiť.

## 1. Kedy sa panel zobrazí

- Len prihlásenému používateľovi, ktorý má v profile vyplnený okres bydliska.
- Ak okres nie je vyplnený, zobrazí sa jednoriadková výzva s odkazom do profilu („Nastav si okres a uvidíš tu svoje počasie“).
- Neprihlásený používateľ panel nevidí a úvodná stránka vyzerá ako dnes.

## 2. Čo bude v paneli

- Nadpis „Moje počasie — okres {názov}“.
- **Búrka**: počet bleskov za posledných 15 minút v mojom okrese a osobitne v susedných okresoch. Ak je 0, píše sa „Bez búrkovej aktivity“.
- **Vietor**: najsilnejší náraz za poslednú hodinu z okresu (v km/h, so stanicou). Ak nič, riadok sa nezobrazí.
- **Hlásenia**: počet aktívnych hlásení v okrese + posledný typ javu, s odkazom na mapu hlásení.
- **Teplota**: aktuálna teplota najbližšej stanice k okresu (z už načítaných meraní SHMÚ).
- Farebný pruh podľa najvyššej závažnosti (pokoj / sledovať / nebezpečenstvo), aby bolo na mobile jasné, či treba pozor.

## 3. Správanie

- Dáta sa berú z už existujúcich zdrojov (blesky, nárazy vetra, hlásenia, merania SHMÚ) — žiadne nové tabuľky ani nové polling úlohy.
- Obnova každých 5 minút, na pozadí nie, rovnako ako zvyšok stránky.
- Kým sa dáta načítajú, je namiesto panelu kostra, aby stránka „neposkakovala“.

## 4. Čo sa nemení

- Obľúbené stanice, mapa hlásení a teplotné extrémy ostávajú tam, kde sú.
- Notifikácie a ich nastavenia sa nemenia.
- Archív sa nevracia.

## Technické detaily

- Nová serverová funkcia `getMyWeather` v `src/lib/my-weather.functions.ts`: vstup `{ okres }`, v jednom volaní spočíta blesky (`lightning_strikes` za 15 min), najsilnejší náraz (`wind_gusts` za 60 min), aktívne hlásenia (`reports`) pre okres a susedov z `OKRES_NEIGHBORS`; číta cez `createServerSupabaseClient` (verejné čítanie, žiadne osobné údaje v odpovedi).
- Nový komponent `src/components/HomeMyWeather.tsx`, vložený v `src/routes/index.tsx` medzi `<FlashNews />` a `<HomeFavoriteStations />`; okres berie z `getProfile` (rovnako ako `useFavoriteStations`), teplotu z už cachovaného kľúča `["sk-observations"]`.
- Najbližšia stanica sa určí podľa vzdialenosti k ťažisku okresu z existujúceho `public/data/sk-districts.geojson`, alebo priamo z okresu stanice, ak ho meranie nesie.
- Prahy závažnosti sa opria o existujúce konštanty v `src/lib/lightning-constants.ts` a `src/lib/wind-constants.ts`, aby sa nezdvojovali čísla.
