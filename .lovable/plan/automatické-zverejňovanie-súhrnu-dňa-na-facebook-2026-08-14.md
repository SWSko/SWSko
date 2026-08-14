Automatické zverejňovanie Súhrnu dňa na Facebook

Cieľ: Keď sa večer vygeneruje článok „Súhrn počasia — dnes“, automaticky sa zverejní aj na Facebook stránku severe.weather.slovakia. Bez Business Portfolia, len s jedným tokenom, ktorý si raz skopíruješ.

Tvoje kroky (max 10 minút, raz)

1. Otvor https://developers.facebook.com/tools/explorer/ a prihlás sa rovnakým účtom, ako spravuješ stránku severe.weather.slovakia.
2. Vpravo hore v rozbaľovači vyber svoju Meta Appku (ak nemáš, vytvorím ju krok za krokom v návode, ktorý ti dám). Ak ešte nemáš appku, najprv ju založíme — bude to jednoduchá „App for Pages“.
3. V „User or Page Token“ prepni na „Page Token“ a vyber stránku severe.weather.slovakia.
4. Skopíruj zobrazený token (dlhý reťazec).
5. Odošleš mi ho cez bezpečné uloženie (Lovable secrets) a ja ho zapojím do projektu. Token platí 60 dní — pred koncom platnosti ti dám jednoduchý návod na obnovenie.

Moje kroky v projekte

1. Databáza: pridám stĺpec `fb_post_id` do tabuľky `articles`, aby sme vedeli, ktorý súhrn už bol zdielený, a neposielali duplicitu.
2. Serverový helper: vytvorím `src/lib/facebook.server.ts` s funkciou na publikovanie príspevku cez Meta Graph API. Bude posielať nadpis, krátky text, odkaz na článok a FB si sám stiahne aktuálny náhľadový obrázok (og:image) z našej stránky.
3. Prepojenie so Súhrnom dňa:
   - Cron, ktorý večer volá `/api/public/hooks/daily-summary`, po vytvorení článku automatický zavolá Facebook helper.
   - Ak zverejnenie na FB z nejakého dôvodu zlyhá, článok sa aj tak uloží na web — nedôjde k strate súhrnu.
4. Admin rozhranie: v sekcii na manuálne generovanie súhrnu pridám prepínač „Zverejniť aj na Facebook“ a indikátor, či už bol daný deň zdielený.
5. Bezpečnosť: token a Page ID budú uložené ako `FB_PAGE_ACCESS_TOKEN` a `FB_PAGE_ID` v Lovable secrets, nie v kóde.
6. Fallback: ak token chýba alebo je neplatný, súhrn sa normálne publikuje na webe a v adminovi sa zobrazí upozornenie, že FB zdieľanie zlyhalo.

Ako bude príspevok vyzerať na Facebooku

- Titulok a krátky text vygenerovaný zo súhrnu dňa.
- Odkaz na článok napr. `https://swsko.sk/aktuality/suhrn-pocasia-2026-08-14`.
- Facebook automaticky zobrazí náhľadový obrázok podľa nášho og:image (ten už máme nastavený a aktualizovaný s logom SWS).

Čo nepotrebujeme riešiť

- Nepotrebujeme Business Portfolio.
- Nepotrebujeme platiť Meta — základné publikovanie na vlastnú stránku je zadarmo.
- Nepotrebujeme robiť obrázok priamo cez API, stačí odkaz, z ktorého FB vezme og:image.

Čo potrebujem od teba teraz

- Potvrď, že chceme ísť týmto smerom.
- Ak áno, pošlem ti presný návod s obrázkami, ako získať Page Access Token a ak ešte nemáš, ako založiť Meta Appku.
