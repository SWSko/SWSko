# Iný zdroj zrážok: čo je k dispozícii a čo odporúčam

## Čo som overil naživo

| Zdroj | Stav | Čo dáva |
|---|---|---|
| RainViewer (teraz) | funguje | farebné radarové dlaždice; intenzitu musíme hádať z farby pixela |
| Open-Meteo (radarom korigované DWD dáta) | funguje, bez kľúča, zadarmo | konkrétne **mm za 15 minút** pre ľubovoľný bod |
| SHMÚ opendata | server neodpovedá (aj priame radarové URL vracajú 404) | nepoužiteľné bez prístupu/registrácie |
| MET Norway nowcast | odmieta naše súradnice (pokrýva len Škandináviu) | nepoužiteľné |
| OpenWeather / Meteoblue radar | vyžaduje platený kľúč | alternatíva až keby bolo treba |

Zaujímavé zistenie z dnešnej situácie: RainViewer nad Dunajskou Stredou echo ukazuje, ale Open-Meteo hlási 0,0 mm — teda pravdepodobne ide o zrážky, ktoré nedopadajú na zem (virga) alebo slabé echo. Presne tento typ falošných hlásení nás dnes trápi.

## Odporúčanie: kombinácia, nie výmena

Radar necháme na kreslenie tvaru oblastí (to Open-Meteo nevie), ale hlásenie vznikne až keď to potvrdia namerané milimetre.

1. Mapa `/zrazky` zostáva na RainViewer radare – vizuálne je najlepší a je zadarmo.
2. Automatické hlásenia: po radarovej detekcii sa pre stred zasiahnutého okresu overí Open-Meteo (posledných 15–30 min).
   - 0 mm → hlásenie nevznikne (odfiltruje virgu a rušenie).
   - 0,1–2 mm/15 min → „Dážď“.
   - nad 2 mm/15 min → „Silný dážď“ (spolu s radarovým jadrom).
3. Rovnaká kontrola pri mazaní: hlásenie zmizne, keď radar aj mm klesnú na nulu.
4. Výsledky Open-Meteo sa krátko cachujú (jedno volanie na okres za beh, max ~79 bodov raz za 10 minút) – limit služby to bez problémov znesie.
5. Do admin prehľadu úloh sa zapíše, koľko okresov radar navrhol a koľko z nich mm potvrdili, aby sa dala presnosť sledovať.

## Technická poznámka

Nový modul `src/lib/precip-gauge.server.ts` (dopyt na `api.open-meteo.com/v1/forecast` s `minutely_15=precipitation`, dávkovo pre viac bodov naraz), napojenie v `src/lib/precip.server.ts` medzi zostavenie `hits` a vytváranie hlásení, prahy v `src/lib/precip-clusters.ts` zostávajú pre kreslenie mapy nezmenené.
