# Ranný automatický príspevok na Facebook

## Čo vieme ráno vygenerovať z dát, ktoré už máme

Všetky údaje na to už na webe existujú, takže sa príspevok zostaví úplne sám — bez ručného zásahu.

### Možnosti obsahu (vyber, ktoré chceš)

1. **Ranný súhrn + predpoveď na dnes** (odporúčané ako hlavný príspevok)
   - Obrázok: mapa Slovenska s dennými teplotami na dnes (štýl, aký už sťahuješ ručne).
   - Text: nočné minimum z nameraných hodnôt, očakávané denné maximum, vietor, šanca na zrážky/búrky podľa modelov, 2–3 vety.
   - Príklad: „Dobré ráno! V noci bolo najchladnejšie v Poprade (4,2 °C). Dnes sa oteplí na 26–30 °C, na západe popoludní hrozia búrky.“

2. **Nočné minimá** (grafika už existuje — nočné minima sme mali, len sme ich vypli)
   - Môže sa vrátiť ako súčasť ranného príspevku, nie samostatne.

3. **Predpoveď búrok na dnes**
   - Ak modely ukazujú zvýšenú šancu búrok, ráno vyjde samostatný krátky príspevok s mapou rizika.
   - Ak je deň pokojný, príspevok sa preskočí (nechceme spamovať).

4. **Rekordy včerajšieho dňa**
   - „Včera bolo najteplejšie v…, najsilnejší náraz vetra namerali v…, spadlo najviac zrážok v…“ — z údajov staníc.

### Navrhované nastavenie

- **Jeden ranný príspevok o 7:00** (Bratislava): ranný súhrn + predpoveď dňa (bod 1), voliteľne doplnený rekordami včerajška (bod 4) v texte.
- **Búrkový príspevok len keď to dáva zmysel** (bod 3) — napr. o 7:30, len pri výraznom riziku.
- Odkaz na web a hashtagy do prvého komentára, ako doteraz.
- Funguje len pre Slovensko (CZ/AT zatiaľ na FB nechodí).
- V adminovi pri Facebooku pribudne samostatný prepínač „Ranný príspevok“ a tlačidlo „Zverejniť teraz“ na vyskúšanie.
- Ak zlyhá, zapíše sa do prehľadu úloh s dôvodom — rovnako ako pri hodinových príspevkoch.

## Technická časť

- Nový `src/lib/morning-facebook.server.ts` — zber dát: nočné minimá (`temp-window.server`), predpoveď modelov (`district-forecast`), rekordy včerajška (`station_daily_extremes` / `day-records`).
- Obrázok: existujúci renderer teplotnej mapy (`country-map-image` / `forecast-image`), žiadna nová grafika.
- Nový hook `src/routes/api/public/hooks/morning-facebook.ts` cez `runJob("morning-facebook", ...)`; pg_cron napr. `0 5 * * *` UTC (= 7:00 SEČ).
- Admin: prepínač + manuálne spustenie v `src/routes/_authenticated/admin.facebook.tsx`.
- Duplicitná ochrana: raz za deň, kontrola cez `job_runs` ako pri ostatných úlohách.

## Otázky pred schválením

1. Má to byť jeden príspevok (súhrn + predpoveď + rekordy včera), alebo radšej viac samostatných počas rána?
2. O ktorú hodinu? (návrh 7:00)
3. Zapracovať do textu aj aktuálnu textovú predpoveď od adminov, ak existuje čerstvá?
