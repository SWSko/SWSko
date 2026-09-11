# Mapa zrážok z meteostaníc SHMÚ

## Odpoveď: áno, dáta sú voľne dostupné

Overené naživo:
- SHMÚ opendata (`opendata.shmu.sk`) je verejné, bez kľúča a bez registrácie.
- Minútové staničné dáta, ktoré už sťahujeme, obsahujú aj **`zra_uhrn` — úhrn zrážok** pre každú stanicu (dnes ho čítame, ale na mape ho nezobrazujeme).
- Okrem toho existuje denný/hodinový archív po stanicach — vhodný na úhrny za 1 h, 6 h, 24 h.

## Čo navrhujem postaviť

### Nová mapa „Zrážky zo staníc“
- Mapa Slovenska (náš štýl s okresmi), na ktorej každá meteostanica svieti farebným bodom podľa nameraného úhrnu:
  - 0 mm — sivá (sucho)
  - do 1 mm — svetlomodrá
  - 1–5 mm — modrá
  - 5–15 mm — zelená/žltá
  - 15+ mm — oranžová/červená (výdatné zrážky)
- Prepínač obdobia: **posledná hodina / 6 hodín / 24 hodín**.
- Po kliknutí na stanicu detail: presný úhrn, čas posledného merania, link na detail stanice.
- Umiestnenie: ako nová vrstva/pohľad na existujúcej stránke `/zrazky` (radar zostane, pridá sa prepínač „Radar / Stanice“), aby sa nemnožili stránky.

### Čím sa to líši od radarovej mapy
- Radar ukazuje odrazivosť (odhad), stanice ukazujú **skutočne namerané milimetre** — doplnkové informácie, nie náhrada.
- Pri búrkach sa dá pekne vidieť, kde radar „trafil“ a koľko reálne spadlo.

## Technická časť

- Zdroj úhrnov: existujúci `fetchShmuReadings` (pole `rain` už je) + prípadne dopočet 6 h / 24 h z tabuľky `station_history` (údaje už ukladáme každých 10 minút — 24 h úhrn vieme spočítať z histórie bez nových dopytov na SHMÚ).
- Nový komponent `StationPrecipMap.tsx` nad existujúcou SVG mapou okresov; farebná škála v mm.
- Úprava `/zrazky`: prepínač Radar | Stanice (predvolený Radar).
- Žiadna nová databázová tabuľka, žiadne nové pozadie úlohy — všetko z dát, ktoré už máme.
- Atribúcia „Zdroj: SHMÚ“ zostáva.

## Rozsah a otázky

1. Prepínač Radar/Stanice priamo na `/zrazky` — súhlasíš, alebo chceš samostatnú stránku?
2. Predvolené obdobie: 24 h (najkrajší prehľad dňa)?
3. Export obrázka mapy staníc (na Facebook) zatiaľ neriešim — doplním až keď si mapu obľúbiš.

Pozn.: Plán „Ranný automatický príspevok na Facebook“ zostáva otvorený samostatne — toto ho nenahrádza.
