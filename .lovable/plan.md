Dokončenie automatického zdieľania na Facebook

## Cieľ
Zabezpečiť, aby sa denný súhrn počasia automaticky zverejňoval na stránke Severe Weather Slovakia na Facebooku, a pritom proces získania credentials zvládne užívateľ bez hlbokej technickej znalosti Meta API.

## Súčasný stav
- Integrácia v kóde je hotová: cron, admin UI, Graph API helper, ukladanie `fb_post_id`.
- Pri pokuse o vygenerovanie Page Access Tokenu v Graph API Explorer vyskočila chyba: `Invalid Scopes: manage_pages, pages_show_list`.
- Aplikácia SWSko v Meta for Developers pravdepodobne nemá aktivované oprávnenia Pages a nie je overená pre Business Verification.
- Užívateľ je Admin na cieľovej facebook stránke, čo je dobrý predpoklad.

## Plán

1. **Diagnóza a oprávnenia Meta app**
   - Skontrolovať, či aplikácia SWSko v Meta for Developers existuje a v akom režime je (Live / Development).
   - Overiť, či má stránka Severe Weather Slovakia priradenú aplikáciu ako Business.
   - Ak app nemá oprávnenia `pages_manage_posts` a `pages_read_user_content`, navrhnúť ich pridanie a Business Verification, ak to Meta vyžaduje.

2. **Získanie Page Access Token cez Meta for Developers**
   - Prejsť na cestu: Meta for Developers → SWSko → Settings → Advanced, alebo Page Access Token generator priamo v nastaveniach stránky.
   - Alternatívne vytvoriť novú Meta app, ktorá bude mať od začiatku oprávnenia pre Pages (a bude slúžiť len na tento účel).
   - Vygenerovať dlhodobý Page Access Token (nie krátky token z Graph API Explorera) a získať Page ID.

3. **Pridanie credentials do projektu**
   - Uložiť `FB_PAGE_ID` a `FB_PAGE_ACCESS_TOKEN` ako Lovable Cloud secrets cez bezpečný formulár.
   - Overiť, že server ich vidí a admin UI zobrazuje „Facebook je prepojený“.

4. **Vylepšenie admin UI**
   - Rozšíriť nápovedu v `/admin/suhrn` tak, aby pri chybe credentials zobrazila konkrétne kroky vrátane odkazov na Meta for Developers.
   - Pridať tlačidlo „Otestovať prepojenie“, ktoré na pozadí zavolá Facebook API a overí, či token funguje (bez publikovania).

5. **Testovacie zverejnenie**
   - Vygenerovať testovací súhrn s zapnutým zdieľaním na Facebook (môže byť pre včerajší deň alebo dnešok, neskôr sa dá vymazať cez admin).
   - Skontrolovať, či sa príspevok objavil na stránke a či sa uložil `fb_post_id`.
   - Ak test zlyhá, zapísať chybu do `job_runs.detail` a zobraziť ju v admin UI.

6. **Fallback možnosť (ak Meta API nebude dostupná)**
   - Zvážiť pridanie manuálneho tlačidla „Zdieľať na Facebook“, ktoré otvorí štandardný Facebook Share Dialog v prehliadači. Toto nevyžaduje Page Access Token, ale zdieľanie robí užívateľ ručne.

## Očakávaný výsledok
- Denný súhrn sa každý večer automaticky vygeneruje a zverejní na Facebook stránke Severe Weather Slovakia.
- Admin UI ukazuje jasný stav prepojenia a umožňuje ručné otestovanie aj zdieľanie starších súhrnov.
- Ak Facebook API zlyhá, užívateľ vidí konkrétnu chybu a vie, čo s tým.

## Čo potrebujeme od teba
- Prístup do Meta for Developers k aplikácii SWSko (alebo ochotu vytvoriť novú app).
- Potvrdenie, že chceš ísť cestou plne automatického Meta API, aj keď to môže vyžadovať Business Verification.
- Alternatívne súhlas s fallbackom manuálneho zdieľania, ak by plná automatizácia nebola možná.
