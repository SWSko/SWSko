# Európsky radar — nový podklad CARTO Dark Matter

## Cieľ
Nahradiť Esri podklad na `/radar-europa` podkladom **CARTO Dark Matter** — tmavý, minimalistický, s jemnými hranicami štátov a názvami miest, na ktorom radarové dáta najlepšie vyniknú.

## Kroky
1. **Interaktívna mapa** (`src/components/EuroRadarMap.tsx`)
   - Podkladové dlaždice: `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png`
   - Popisky: `dark_only_labels` vrstva nad radarom (názvy štátov a miest nad dátami, nie pod nimi)
   - Odstránenie Esri `World_Boundaries_and_Places` vrstvy
   - Atribúcia: © OpenStreetMap contributors © CARTO

2. **Proxy endpoint pre export** (`src/routes/api/public/tiles/...` alebo rozšírenie existujúceho)
   - CARTO dlaždice majú CORS obmedzenia — export obrázkov pôjde cez serverový proxy, rovnako ako doteraz pri Esri

3. **Export obrázkov** (`src/lib/region-image.ts` / európsky export)
   - Export skladá: CARTO Dark Matter podklad → radar → CARTO popisky, podľa aktuálne priblíženého výrezu
   - Zachová sa brandovaná grafika (logo, legenda, čas)

4. **Overenie**
   - HTTP 200 pre mapu aj proxy
   - Playwright screenshot mapy a exportu

## Poznámky
- Národné radary (SK/CZ/AT) zostávajú bezo zmeny
- CARTO Dark Matter je bezplatný pre webové použitie s atribúciou
