# Automatické zdieľanie Súhrnu dňa na Facebook

Po vygenerovaní večerného článku „Počasie … — súhrn dňa“ sa príspevok automaticky uverejní na FB stránku Severe Weather Slovakia: náhľadová fotka + krátky text + odkaz na článok.

## Ako to bude fungovať

1. Večerný job vytvorí článok (ako doteraz).
2. Hneď po úspešnom vytvorení sa zavolá publikovanie na Facebook cez oficiálne Graph API.
3. Príspevok bude obsahovať:
   - fotku súhrnu (búrka / vietor / dážď / horúčava / pokojný deň),
   - text: nadpis + perex (max. cca 500 znakov),
   - odkaz `https://swsko.sk/aktuality/suhrn-pocasia-YYYY-MM-DD`.
4. Výsledok (ID príspevku alebo chyba) sa uloží k článku, takže sa nikdy neuverejní dvakrát a v admine bude vidieť stav.
5. Ak FB zlyhá, článok ostane zverejnený na webe — job sa nepokazí, len sa zaznamená chyba.

## Čo potrebujem od teba (spravím ti návod krok za krokom)

Na publikovanie treba dve hodnoty, ktoré uložím do zabezpečených tajomstiev projektu:

- `FB_PAGE_ID` — číselné ID stránky
- `FB_PAGE_ACCESS_TOKEN` — dlhodobý token stránky (nikdy nevyprší, ak je vygenerovaný správne)

Postup (dám ti ho aj v chate pri realizácii):
1. developers.facebook.com → Create App → typ „Business“.
2. Pridať produkt **Facebook Login for Business**, appku prepojiť s Business účtom stránky.
3. V **Graph API Exploreri** vybrať appku a stránku, povoliť oprávnenia `pages_manage_posts`, `pages_read_engagement`, `pages_show_list`.
4. Vygenerovaný krátkodobý user token vymeniť za dlhodobý a z neho získať **Page token** (`/me/accounts`).
5. Appka musí prejsť App Review na `pages_manage_posts`, ak má publikovať trvalo pre stránku, ktorú nevlastní appka — pri vlastnej stránke a rolách admina stačí režim Development + token stránky.

## Technická časť

- Nový modul `src/lib/facebook.server.ts`: `publishPhotoPost({ imageUrl, message, link })` → `POST https://graph.facebook.com/v21.0/{PAGE_ID}/photos` s `url`, `caption`, `access_token`. (Fotka + text + odkaz v texte; FB neumožňuje link preview a fotku naraz, preto odkaz ide do textu.)
- Obrázky sa musia dať načítať verejne — použijú sa absolútne URL `https://swsko.sk/suhrn/*.jpg`.
- `src/lib/daily-summary.server.ts`: po `insert` článku zavolá publikovanie a vráti aj `fbPostId`.
- Migrácia: do `articles` pridať stĺpce `fb_post_id text` a `fb_posted_at timestamptz` (idempotencia + prehľad v admine).
- Tajomstvá `FB_PAGE_ID`, `FB_PAGE_ACCESS_TOKEN` čítané vnútri handlera.
- V admine (`admin.index.tsx`) malý stav „Posledný FB príspevok“ + tlačidlo na manuálne doposlanie, ak automatika zlyhala.

## Rozšíriteľnosť

Rovnaký modul sa neskôr dá použiť aj pre Flash News, výstrahy a Instagram (IG Graph API cez tú istú appku).
