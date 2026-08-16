# Automatické zdieľanie mapy hlásení na Facebook

Ak je v aktuálnom okne aspoň 5 okresov s hláseniami, raz za hodinu sa na Facebook uverejní mapa hlásení s popisom — čo je nahlásené, v ktorom okrese a s nameranými hodnotami (teplota, vietor).

## Ako to bude fungovať

1. Každú hodinu (o :10) sa spustí kontrola aktívnych hlásení.
2. Spočítajú sa **okresy s hlásením** za posledných 60 minút. Ak je ich menej ako 5, nič sa nedeje (zapíše sa len záznam do prehľadu úloh).
3. Ak je ich 5 a viac, vygeneruje sa mapa Slovenska s vyznačenými okresmi (rovnaký vizuál ako mapa hlásení na webe) a uverejní sa na FB.
4. Popis príspevku obsahuje:
   - zhrnutie javov (napr. „Búrka v 3 okresoch, silný vietor v 2“),
   - zoznam okresov s javom a časom,
   - namerané hodnoty z najbližšej stanice pre daný okres — teplota a náraz vetra, ak sú k dispozícii,
   - odkaz na `/hlasenia` a hashtagy v prvom komentári (rovnako ako pri teplotách).
5. Ochrana pred spamom: príspevok najviac raz za hodinu a nový sa neuverejní, ak sa od posledného príspevku zloženie okresov a javov výrazne nezmenilo (menej ako 2 nové okresy).
6. V admin rozhraní pribudne tlačidlo na ručné vynútenie príspevku (`force`) a náhľad obrázka bez odoslania.

## Nastaviteľné prahy

- minimálny počet okresov: 5 (uložené ako konštanta, jednoducho zmeniteľné),
- okno platnosti hlásení: 60 minút,
- interval: 1× za hodinu,
- automatické hlásenia (blesky, vietor, dážď) sa do počtu započítavajú tiež.

## Technická časť

- `src/lib/reports-facebook.server.ts` — hlavná logika: načítanie hlásení cez admin klienta, agregácia podľa okresov a javov, kontrola prahu a duplicity cez tabuľku `job_runs` (rovnaký vzor ako `daily-max-facebook.server.ts`).
- `src/lib/reports-image.server.ts` — serverový SVG render mapy hlásení (okresné polygóny, farby javov z `jav-style.ts`, logo, hlavička/pätička) prevedený na PNG cez `svgToPng` zo `svg-render.server.ts`. Klientsky `report-image.ts` beží na Canvas, preto potrebuje serverový SVG variant, obdobne ako `temp-window-image.server.ts`.
- Hodnoty do popisu: teplota z posledných meraní staníc (`shmu-current.server.ts`) a nárazy vetra (`wind.server.ts`), priradené k okresu podľa najbližšej stanice cez `geo-utils.ts`.
- `src/routes/api/public/hooks/reports-facebook.ts` — hodinový hook, overuje `apikey`, volá logiku a zapisuje výsledok do `job_runs`.
- `pg_cron` job `reports-facebook` na `10 * * * *` volajúci ten hook.
- Admin: tlačidlo „Uverejniť hlásenia na FB“ + náhľad v existujúcej admin sekcii pre FB/monitoring.
