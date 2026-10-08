# Upozornenie „zrážky do 30 minút"

## Čo už máme

- Na webe už beží krátkodobá predpoveď zrážok (komponent „Bude pršať?" na mapách) — zdroj Open-Meteo `minutely_15`, horizont 2 hodiny, krok 15 minút. Vie povedať „začína pršať o X minút" pre ľubovoľný okres vo všetkých 5 krajinách.
- Zatiaľ sa ale zobrazuje len na stránke — **žiadne upozornenie na telefón sa neposiela**.

## Ako sa určí, kedy poslať upozornenie

Rýchlosť a smer pohybu zrážok nepočítame sami z radarových snímok. Použijeme hotovú krátkodobú predpoveď Open-Meteo `minutely_15`, ktorá už v sebe kombinuje radarovú extrapoláciu (nowcasting) s numerickými modelmi. Pre každý okres vráti zrážky po 15-minútových krokoch na 2 hodiny dopredu — teda priamo čas, kedy zrážky začnú. Upozornenie sa pošle, keď predpoveď hovorí „začiatok do ~45 minút". Toto je spoľahlivejšie než vlastný výpočet rýchlosti z radarových snímok, ktorý by pri búrkach (vznikajú a zanikajú) často klamal.

## Čo pribudne

1. **Nová kontrola každých 15 minút** (cron): prejde okresy, v ktorých majú používatelia zapnuté upozornenia, a opýta sa krátkodobej predpovede.
2. **Push upozornenie** „Za približne 30 minút sa vo vašom okrese očakávajú zrážky" (s odhadom intenzity: slabé/stredné/silné) — pošle sa, keď:
   - teraz neprší a zrážky majú začať do ~45 minút,
   - používateľ má okres ako domovský (alebo susedný) a zapnuté hlásenia z okolia,
   - upozornenie na ten istý okres sa poslalo naposledy pred viac ako 3 h (cooldown cez existujúce `claim_push_slot`).
3. **Nový prepínač v profile** „Blížiace sa zrážky" (predvolene zapnutý), aby si to každý vedel vypnúť. Rešpektuje tiché hodiny (silný dážď prejde, slabý nie).
4. Funguje pre všetkých 5 krajín (SK/CZ/AT/PL/HU) podľa domovského okresu v profile.

## Technické detaily

- Nový cron job `nowcast-poll` (každých 15 min) v `cron.job`, handler `src/lib/nowcast-poll.server.ts`.
- Zoznam okresov na kontrolu: distinct `home_okres` + `home_country` z `profiles` kde `notif_report = true` (plus nový stĺpec `notif_rain_nowcast boolean default true`).
- Odoslanie cez existujúci `push-targeting.server.ts` (cielenie na okres + susedov, krajina, tiché hodiny).
- **Riziko:** Open-Meteo má denný limit a serverová IP už bola raz zablokovaná. Riešenie: kontrola len okresov so skutočnými odberateľmi (rádovo desiatky dotazov/15 min), spoločná cache 15 min na okres; ak limit padne, kontrola sa na ten beh preskočí (žiadne falošné upozornenia).

## Overenie

- Manuálne spustenie kontroly, kontrola záznamu v `job_runs` a doručenia testovacieho pushu.
