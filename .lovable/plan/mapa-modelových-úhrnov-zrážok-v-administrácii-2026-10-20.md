# Mapa modelových úhrnov zrážok v administrácii

## Čo pribudne
Nová stránka v administrácii **„Modelové úhrny zrážok"** (odkaz v prehľade administrácie, vidia ju len administrátori a moderátori).

1. **Mapa Slovenska** s okresmi, rovnaký tmavý vzhľad ako ostatné mapy.
2. **Prepínač modelu:** ICON-D2 (2,2 km, len západ a stred SR), HARMONIE-AROME, ICON-EU, ECMWF, GFS, ARPEGE a **Priemer modelov**.
3. **Prepínač obdobia:** 24 h alebo 48 h od najbližšej celej hodiny.
4. **Zobrazenie podľa prílohy:** plne vyfarbené plochy úhrnu cez celé územie, s hranicami a skratkami okresov. Sedem pásiem: 0–5 mm tmavozelená, 5–15 mm svetlozelená, 15–30 mm tyrkysová, 30–50 mm modrá, 50–75 mm ružovofialová, 75–100 mm červená, nad 100 mm tmavohnedočervená. Pri priblížení sa ukážu aj čísla v mm.
5. **Legenda** v tvare ako na predlohe (dva stĺpce farebných bodov s rozpätiami), čas Od–Do, čas behu modelu a súhrn: najvyšší úhrn, kde a priemer za SR.
6. **Porovnanie modelov:** malá tabuľka pod mapou — max a priemer úhrnu za každý model, aby bolo vidno, ako sa modely rozchádzajú.
7. Ťuknutím na bod sa zobrazí úhrn zo všetkých modelov pre to miesto.

## Čo sa nemení
Verejné mapy, predpovede okresov ani AI predpoveď po oblastiach.

## Technické detaily
- Údaje: Open-Meteo `hourly=precipitation`, sieť bodov cca 0,2° nad SR (~200 bodov), `forecast_days=3`; úhrn sa sčíta v prehliadači za 24/48 h.
- Sťahuje prehliadač administrátora (rovnako ako pri návrhu predpovede po oblastiach), po modeloch a dávkach, aby sa obišiel serverový limit 429; výpadok jedného modelu nezruší ostatné. Cache v pamäti relácie na 1 h.
- ICON-D2 iba pre body v jeho doméne (lon ≤ 18,3°), mimo neho sa body vynechajú a zobrazí sa poznámka.
- Plocha: interpolácia mriežky a izočiary cez d3-contour (už v projekte), vykreslené v Leaflet nad okresmi.
- Nová route pod `_authenticated/admin`, kontrola roly cez existujúci `useIsStaff`.
- Overenie Playwright na desktope aj mobile: prepínanie modelov a 24/48 h, údaje sa zobrazia, nič nepreteká.
