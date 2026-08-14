# Automatický príspevok „Denné maximá“ na Facebook o 22:00

Cieľ: každý deň o 22:00 sa na FB stránku automaticky uverejní príspevok **s obrázkom** dennej mapy maxím (rovnaká grafika, akú si dnes sťahuješ v sekcii Počasie → Denné maximá), plus krátky text s najvyššou teplotou dňa.

## Ako to bude fungovať

1. **Serverové vykreslenie obrázka** — dnešná grafika sa kreslí len v prehliadači (canvas), takže server ju vytvoriť nevie. Doplní sa serverová verzia tej istej grafiky: mapa Slovenska + farebné štítky s maximami + hero karta s najteplejšou stanicou + logo a pätička. Vygeneruje sa ako vektor a prevedie na PNG (knižnica `@resvg/resvg-wasm`, funguje v našom prostredí).
2. **Uloženie obrázka** — PNG sa uloží do verejného úložiska (bucket `social`), aby mal stabilnú adresu.
3. **Publikovanie na FB** — nová funkcia `publishPhotoToFacebook` pošle príspevok cez `/{page-id}/photos` s obrázkom a textom (napr. „Denné maximá 14. augusta 2026 — najteplejšie bolo v Hurbanove 33,4 °C. Kompletná mapa: swsko.sk/pocasie“).
4. **Plán o 22:00** — nový verejný hook `/api/public/hooks/daily-max-facebook` + cron záznam o 22:00 (20:00 UTC / 21:00 v zime, riešené kontrolou lokálneho času). Výsledok sa loguje do `job_runs` ako doteraz.
5. **Admin ovládanie** — v `/admin/suhrn` pribudne tlačidlo „Vygenerovať a zverejniť denné maximá“ + náhľad posledného výsledku, aby sa dalo kedykoľvek spustiť ručne alebo otestovať.

## Technické poznámky

- Nová `src/lib/temp-window-image.server.ts` (SVG generátor, zdieľa projekciu a farebnú škálu s klientskou verziou), `src/lib/social-upload.server.ts` (upload do Storage).
- Rozšírenie `src/lib/facebook.server.ts` o publikovanie fotky.
- Rovnaké okno ako dnes v UI pre denné maximá: 06:00–21:00, len stanice s úplnými dátami v okne.
- Ak sa PNG nepodarí vytvoriť, príspevok sa nepošle a chyba sa zapíše do `job_runs` (žiadny „polovičný“ post).
