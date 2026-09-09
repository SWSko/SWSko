# Poľsko a Maďarsko na webe

Áno, dá sa to — obe krajiny majú bezplatné verejné dáta bez registrácie. Nie sú však rovnako bohaté ako pri Česku a Rakúsku, preto navrhujem rozdielny rozsah.

## Čo je overené

**Maďarsko (HungaroMet)** — otvorený dátový server:
- Merania staníc (teplota, vietor, zrážky), voľne, bez kľúča.
- Radar: kompozit odrazivosti každých 5 minút, aj vo formáte obrázkov aj dátový. Pokrytie 13,5–25,5 °E, 44–50,5 °N (teda aj juh Slovenska).
- Hranice okresov (járás, 197) sú dostupné ako verejné mapové podklady.

**Poľsko (IMGW)** — otvorené dáta:
- Merania staníc (62 hlavných staníc: teplota, vietor, vlhkosť, zrážky, tlak), hodinová aktualizácia, voľne bez kľúča.
- Hranice okresov (powiaty, 380) sú verejne dostupné.
- **Radar verejne dostupný nie je.** IMGW ho ukazuje len vo vlastnej webovej aplikácii, bez oficiálneho dátového rozhrania. Poľský radar teda vedieť neponúkneme (rovnako by nefungovala mapa zrážok postavená na radare).
- Nárazy vetra v hlavnom rozhraní nie sú; treba overiť doplnkový zdroj IMGW, inak nárazy pre PL nebudú.

## Návrh rozsahu

### Maďarsko (plná verzia ako CZ/AT)
- Sekcia „Počasie HU“ v menu, prepínač HU na úvodnej obrazovke.
- Stránky: počasie a mapa teplôt, radar, zrážky, vietor, blesky, hlásenia, predpoveď okresov.
- Automatické hlásenia (búrka, silný vietor, mráz, horúčava, dážď) s rovnakými prahmi ako SK.
- Sťahovanie obrázkov v jednotnej grafike.
- Obnova staníc každých 30 minút, radar každých 10 minút.

### Poľsko (obmedzená verzia)
- Sekcia „Počasie PL“: počasie a mapa teplôt, blesky, hlásenia, predpoveď okresov, vietor (bez nárazov, ak sa zdroj nepotvrdí).
- Bez radaru a bez mapy zrážok z radaru.
- Automatické hlásenia z bleskov, teploty a mrazu; vietor len ak nájdeme nárazy.
- Obnova každých 30 minút.

Ak chceš, môžeme začať Maďarskom (má úplné dáta) a Poľsko doplniť potom.

## Vplyv na výkon a náklady

Každá krajina pridá jeden sťahovací cyklus staníc (30 min) a Maďarsko navyše radar (10 min). Dáta sa načítavajú len pre práve zvolenú krajinu a držia sa v pamäťovej cache, takže návštevník SK verzie nič navyše nesťahuje. Nárast je porovnateľný s tým, čo pridalo Rakúsko.

## Technické detaily

- `src/lib/countries.ts`: pridať `PL` a `HU` (prefixy `/pl`, `/hu`).
- Stanice: `src/lib/pl-stations.server.ts` (JSON zo synop rozhrania IMGW) a `hu-stations.server.ts` (CSV z otvoreného servera HungaroMet), podľa vzoru `cz-stations.server.ts` / `at-stations.server.ts`; história do nových tabuliek `pl_station_history`, `hu_station_history` (s RLS a GRANT-mi).
- Okresy: `public/data/pl-districts.geojson`, `hu-districts.geojson` + obrysy štátov; zoznamy v `pl-districts.ts`, `hu-districts.ts` s ťažiskami pre priraďovanie staníc.
- Radar HU: `src/lib/hu-radar.server.ts` + endpointy `api/public/radar/hu/{frames,image}` s binárnou cache a ETagmi, dBZ stupnica z `dbz-scale.ts`; pri výpadku HTTP 200 s prázdnym výsledkom.
- Blesky: rozšíriť existujúce bounding boxy a okresné priradenie o PL/HU.
- Hlásenia: `reports.country` už existuje — doplniť hodnoty `PL`, `HU` a country-aware geokódovanie obcí.
- Predpoveď okresov: Open-Meteo, žiadna nová integrácia.
- Pollery: `api/public/hooks/pl-stations-poll.ts`, `hu-stations-poll.ts`, naplánované každých 30 minút.
- Exporty obrázkov cez existujúce spoločné renderery (`country-image.ts`, `country-map-image.ts`).
- Facebook automatika zostáva iba pre Slovensko.
