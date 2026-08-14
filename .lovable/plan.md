# Automatické zverejňovanie denného súhrnu na Facebook

## Cieľ
Po vygenerovaní automatického článku „Súhrn dňa“ sa na Facebook stránku zverejní príspevok s cover foto, krátkym textom a odkazom na článok. Systém zabráni duplicitným publikáciam.

## Tvoje kroky (nastavíš raz)
1. Vytvoriť Meta App v režime Developer na `developers.facebook.com`.
2. Pridať produkt „Facebook Login“ a nakonfigurovať prístup k stránkam.
3. Vygenerovať User Access Token so scope `pages_manage_posts`, `pages_read_engagement`.
4. Konvertovať User Access Token na 60-dňový Page Access Token pre cieľovú FB stránku.
5. Získať Facebook Page ID stránky, na ktorú sa bude zverejňovať.
6. Poskytnúť mi Page ID a Page Access Token — uložím ich bezpečne ako projektové secrets, nikde sa nezobrazia v kóde.

## Moje kroky (implementujem)
1. Vytvorím serverový modul `src/lib/facebook.server.ts` s volaním Graph API `/photos` a `/{page-id}/feed`.
2. Pridám stĺpec `fb_post_id` do tabuľky článkov, aby sa príspevok neodosielal duplicitne.
3. Prepojím generátor denného súhrnu s FB publikovaním: po úspešnom uložení článku sa automaticky pokúsi zverejniť na FB.
4. Implementujem fallback: ak FB zlyhá (token, sieť, pravidlá), článok sa aj tak uloží a chyba sa zapíše do logov, aby sa dala diagnostikovať.
5. Pridám jednoduchý admin panel / indikátor, ktorý zobrazí, či bol daný súhrn už zdieľaný na FB.

## Technické detaily
- Použijeme Facebook Graph API v22.0 (aktuálnu stabilnú verziu).
- Príspevok bude obsahovať: cover photo článku, text max ~500 znakov, link `https://swsko.sk/suhrn/{slug}`.
- Tokeny sa čítajú z `process.env` vo vnútri server function, nikdy nie v klientskom kóde alebo repo.
- Pre idempotenciu sa pred odoslaním kontroluje, či článok už nemá `fb_post_id`.
- Ak budeme chcieť neskôr rozšíriť na Instagram, bude potrebné použiť Content Publishing API, ale teraz riešime len Facebook.

## Overenie
- Testovací príspevok na Facebook stránke (po zadaní tokenov).
- Kontrola, že pri opakovanom generovaní rovnakého dňa nevznikne duplikát.
- Kontrola, že pri neplatnom alebo expirovanom tokeni sa článok stále uloží a chyba sa zaloguje.
