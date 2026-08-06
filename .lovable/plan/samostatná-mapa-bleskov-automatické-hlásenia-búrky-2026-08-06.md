# Samostatná mapa bleskov + automatické hlásenia búrky

## Čo pribudne

**1. Nová stránka „Blesky" (`/blesky`)**
- Mapa Slovenska (rovnaký štýl ako mapa hlásení: tenké biele hranice okresov, bez radarových zrážok).
- Živé výboje z Blitzortungu ako body: čerstvé výrazne žlté/biele, staršie postupne blednú (história 15 minút).
- Počítadlo výbojov za posledných 15 minút a zoznam okresov, kde sa práve búrka vyskytuje.
- Okresy sa podfarbia podľa intenzity (počet výbojov za 15 min).
- Odkaz v hlavnej navigácii; radar zostáva ako je (blesková vrstva sa v ňom nemení).

**2. Automatické hlásenie búrky**
- Ak v jednom okrese padne 5 alebo viac výbojov za 15 minút, vytvorí sa bežné hlásenie:
  - typ javu: „Búrka"
  - lokalita: názov okresu, okres: ten istý okres
  - text: „Automaticky detegovaná búrka – X výbojov za posledných 15 minút."
  - autor: „Automat (Blitzortung)"
- Hlásenie sa objaví na mape hlásení aj v zozname posledných hlásení, rovnako ako používateľské.
- Ochrana proti spamu: pre ten istý okres sa nové automatické hlásenie vytvorí najskôr po 30 minútach; server aj tak ďalšie duplicity odmietne.
- Push notifikácia sa pri automatickom hlásení neposiela.

## Ako to bude fungovať (technické detaily)

- Blitzortung poskytuje dáta iba cez WebSocket priamo do prehliadača, serverless backend takéto trvalé spojenie držať nevie. Detekcia preto beží v prehliadači návštevníka, ktorý má otvorenú mapu bleskov alebo radar; server rozhoduje o vytvorení hlásenia, takže viac otvorených prehliadačov nevytvorí viac hlásení.
- Nový komponent `LightningMap.tsx` a nová routa `src/routes/blesky.tsx` s vlastným `head()` (titulok, popis, OG tagy).
- Spoločná logika pripojenia na Blitzortung sa vytiahne z `RadarMap.tsx` do hooku `src/hooks/useLightning.ts` (WS, dekódovanie, TTL, bbox), aby ju používali obe mapy.
- Priradenie výboja k okresu: point-in-polygon nad existujúcim `/data/sk-districts.geojson` (ten istý súbor, aký používa `ReportsMap`), vyhodnotené v prehliadači.
- Nová serverová funkcia `reportStormDetection` v `src/lib/reports.functions.ts`:
  - vstup: `{ okres, strikeCount }`, validácia cez Zod,
  - overí, či za posledných 30 minút neexistuje automatické hlásenie pre daný okres,
  - vloží riadok do `reports` cez server-side klienta so `service_role`, `author_id = NULL`, `author_name = 'Automat (Blitzortung)'`, súradnice = ťažisko okresu.
- Databáza: pridá sa stĺpec `is_auto boolean not null default false` do tabuľky `reports`, aby sa dali automatické hlásenia odlíšiť (vizuálne označenie „AUTO" a dedup dopyt). Žiadne ďalšie zmeny schémy.
- Automatické hlásenia podliehajú rovnakému 45-minútovému automatickému mazaniu ako ostatné.
