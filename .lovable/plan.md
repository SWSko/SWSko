# Mapy s voľbou oblasti: Slovensko / Stredná Európa / Celá Európa

## Čo sa zmení pre návštevníka

Spodný pás máp na úvodnej obrazovke bude mať päť dlaždíc:

```text
Radar    Teploty    Blesky    Vietor    Hlásenia
```

Zrážky z pásu vypadnú, na ich miesto prídu Teploty.

Po kliknutí na Radar, Teploty, Blesky alebo Vietor sa otvorí mapa a nad ňou
prepínač oblasti:

```text
[ Slovensko ]  [ Stredná Európa ]  [ Celá Európa ]
```

- **Slovensko** — dnešná slovenská mapa (rovnaké dáta aj vzhľad).
- **Stredná Európa** — Slovensko, Česko a Rakúsko naraz (dnešná mapa „SK a okolie").
- **Celá Európa** — celoeurópsky pohľad.

Voľba oblasti sa pamätá, takže pri preklikávaní medzi mapami ostáva rovnaká.
Hlásenia zostávajú bez zmeny.

## Odkiaľ budú európske údaje

- **Radar** — už existujúci celoeurópsky kompozit OPERA.
- **Blesky** — rozšírime zber na celú Európu. Výboje mimo strednej Európy
  budeme uchovávať kratšie (cca 3 hodiny), aby databáza nenarastala.
- **Teploty a vietor** — pre celú Európu doplníme sieť približne 500 európskych
  miest a staníc z verejnej služby Open-Meteo (teplota a nárazy vetra),
  obnovovanú každých 30 minút. Pre Slovensko, Česko a Rakúsko sa naďalej
  používajú reálne merania z národných meteoslužieb.

## Menu a staré stránky

Samostatné sekcie „Počasie CZ" a „Počasie AT" v menu nahradí prepínač oblasti.
V menu ostanú Predpovede okresov pre CZ a AT (tie prepínač nerieši).
Pôvodné adresy /cz/... a /at/... budú fungovať ďalej a presmerujú na
príslušnú mapu s prednastavenou oblasťou Stredná Európa, aby existujúce
odkazy nezhasli. Stránka „SK a okolie" a samostatný „Radar Európa" sa
zlúčia do nových máp.

## Technický postup

1. **Dáta**
   - `src/lib/eu-stations.ts` — zoznam ~500 európskych bodov (mesto, lat, lon, krajina).
   - `src/lib/eu-observations.server.ts` — dávkové volanie Open-Meteo
     (`current=temperature_2m,wind_gusts_10m`), cache 30 min, tolerantné na výpadok.
   - `src/lib/eu-observations.functions.ts` — verejná serverová funkcia pre mapu.
   - `lightning-poll.ts`: BBOX rozšíriť na Európu (cca 34–72 N, −12–42 E);
     `resolveOkres` ostáva len pre SK/CZ/AT; retencia mimo regiónu 3 h v `cleanup.server.ts`.

2. **Spoločný rámec máp**
   - `src/lib/map-scope.ts` — typ `MapScope = "SK" | "CE" | "EU"`, hranice
     výrezu, zdroje geojson a podklady pre každú oblasť.
   - `src/hooks/useMapScope.ts` — voľba uložená v localStorage + query param `?oblast=`.
   - `src/components/maps/ScopeTabs.tsx` — prepínač nad mapou.
   - `src/components/maps/ScopedMap.tsx` — jedna mapa, ktorá podľa `scope`
     poskladá vrstvy: radarové overlaye (SHMÚ/ČHMÚ/INCA vs. OPERA),
     blesky, vetrové body, teplotné body.

3. **Stránky**
   - `/radar`, `/pocasie` (teploty), `/blesky`, `/vietor` prepnuté na `ScopedMap`.
   - `/zrazky` vypadne z pásu máp; stránka ostane dostupná cez menu Počasie SK.
   - `/cz/*`, `/at/*`, `/sk-a-okolie`, `/radar-europa` → presmerovania na
     nové mapy s parametrom oblasti; sitemap a `nav-config.ts` upraviť.

4. **Sťahovanie obrázkov**
   - Exporty zostanú zachované; renderer dostane `scope` a použije existujúce
     celoeurópske resp. regionálne výrezy.

## Mimo rozsahu

- Hlásenia (ostávajú v dnešnej podobe, oblasť sa ich netýka).
- Automatické hlásenia a notifikácie — naďalej len SK, CZ, AT.
- Facebook výstupy — bez zmeny.
