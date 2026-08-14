Facebook zdieľanie bez Business Portfolio

## Cieľ
Automaticky zverejňovať denný súhrn na Facebook stránku Severe Weather Slovakia, a to bez nutnosti zakladať Business Portfolio alebo Business Verification. Ak to z technických dôvodov nebude možné, pridať jednoduché tlačidlo na ručné zdieľanie, ktoré nepotrebuje žiadne API tokeny.

## Súčasný stav
- Integrácia v kóde je hotová: cron, admin UI, Graph API helper, ukladanie `fb_post_id`.
- V Graph API Explorer vyskočila chyba: `Invalid Scopes: manage_pages, pages_show_list` — aplikácia SWSko nemá priradené oprávnenia pre Pages.
- Užívateľ je Admin na stránke Severe Weather Slovakia.

## Plán

### Vetva A: Plne automatické zdieľanie cez Meta API (bez Business Portfolio)

1. **Vytvorenie novej jednoduchej Meta aplikácie**
   - Prejsť na https://developers.facebook.com/apps/
   - Kliknúť **Create App** → vybrať **Other** → **Business** (pozor, nie Business Portfolio, iba typ aplikácie „Business“).
   - Zadať názov napr. **SWSko AutoPost** a kontaktný email.
   - Po vytvorení aplikácie prejsť do **Dashboard** → **Add Product** → **Facebook Login** (alebo priamo **Graph API**).

2. **Pridanie oprávnení pre stránky**
   - Prejsť do **App Settings** → **Basic** a skontrolovať, že aplikácia je v režime **Development** (nie Live).
   - Prejsť do **Graph API Explorer** (https://developers.facebook.com/tools/explorer/).
   - Vpravo hore vybrať novú aplikáciu **SWSko AutoPost**.
   - V poli **User or Page** vybrať **Get Page Access Token** (nie Get User Access Token).
   - Ak sa zobrazí výzva na prihlásenie, prihlásiť sa účtom, ktorý je adminom stránky.
   - Ak sa zobrazí chyba oprávnení, vrátiť sa do app a v **Graph API Explorer** pridať oprávnenia: `pages_manage_posts`, `pages_read_user_content`, `pages_show_list`.
   - Znovu kliknúť **Generate Access Token**.

3. **Získanie Page ID a Page Access Token**
   - V Graph API Explorer po úspešnom generovaní by malo vpravo pribudnúť pole s dostupnými stránkami.
   - Vybrať stránku **Severe Weather Slovakia**.
   - Skopírovať:
     - **Page ID** (dlhé číslo, napr. `123456789012345`) — ak ho nevidíš, v Graph API Explorer zmeň query na `me?fields=id,name` a stlač Submit.
     - **Page Access Token** (dlhý reťazec začínajúci `EAAL...` alebo podobne).
   - **Dôležité:** Tento token z Graph API Exploreru je väčšinou krátkodobý (platí pár hodín). Na trvalý token si ho musíme vymeniť — na to budeme potrebovať krok 4, alebo použiť iný nástroj.

4. **Výmena krátkeho tokenu za dlhodobý (60 dní)**
   - Otvoriť v prehliadači (v priečinku, kde nie je nikto iný):
     ```
     https://graph.facebook.com/v22.0/oauth/access_token?grant_type=fb_exchange_token&client_id=<APP_ID>&client_secret=<APP_SECRET>&fb_exchange_token=<KRÁTKY_TOKEN>
     ```
   - `<APP_ID>` a `<APP_SECRET>` nájdeš v **App Settings** → **Basic**.
   - `<KRÁTKY_TOKEN>` je token skopírovaný z Graph API Exploreru.
   - Výsledkom bude dlhší token (platí 60 dní).
   - Facebook občas tento postup zablokuje, kým aplikácia nie je overená — ak sa to stane, automatizácia cez token nebude spoľahlivá a prejdeme na vetvu B.

5. **Uloženie credentials do projektu**
   - Uložiť `FB_PAGE_ID` a `FB_PAGE_ACCESS_TOKEN` ako Lovable Cloud secrets.
   - Overiť v admin UI, že sa zobrazí „Facebook je prepojený“.

6. **Testovanie**
   - Vygenerovať testovací denný súhrn s zapnutým zdieľaním na Facebook.
   - Skontrolovať, či sa príspevok objavil na stránke.

### Vetva B: Jednoduché ručné zdieľanie (žiadne tokeny, žiadna app)

1. **Pridanie tlačidla „Zdieľať na Facebook“**
   - V detaile každého denného súhrnu (a prípadne aj článkov, predpovedí, máp) pridať tlačidlo, ktoré otvorí:
     ```
     https://www.facebook.com/sharer/sharer.php?u=<URL>&quote=<TEXT>
     ```
   - Toto nevyžaduje žiadnu registráciu, token ani Business Verification.
   - Užívateľ klikne, otvorí sa Facebook, príspevok sa predvyplní URL a textom, a stačí ho potvrdiť.

2. **Pridanie tlačidla „Zdieľať na WhatsApp, Messenger, Email“**
   - Využiť existujúce `ShareButtons` alebo podobný komponent.

3. **V admin UI pre denný súhrn**
   - Ponechať možnosť „Zdieľať na Facebook“ aj ako ručné tlačidlo, aj ako automatický prepínač (ak je vetva A úspešná).

### Vetva C: Pollingový fallback cez „najprv stránku, potom zdieľanie“

1. **Ak vetva A zlyhá kvôli oprávneniam**, pridať do admin UI tlačidlo, ktoré vygeneruje príspevok s pripraveným textom a obrázkom do schránky/nového okna, aby užívateľ mohol obsah skopírovať a vložiť na Facebook ručne.

## Očakávaný výsledok
- Ideálne: Denný súhrn sa každý večer automaticky zverejní na Facebook stránke.
- Fallback: Užívateľ má jedným klikom pripravený obsah na ručné zdieľanie na Facebook, bez potreby API tokenov.
- Admin UI bude obsahovať jasný návod priamo na stránke, aby si to vedel nastaviť kedykoľvek znova.

## Čo potrebujeme od teba
- Potvrdiť, či chceš najprv skúsiť vetvu A (automatické cez Meta API, môže byť obmedzené) alebo rovno ísť vetvou B (ručné zdieľanie, žiadna appka).
- Ak chceš vetvu A, potrebné je, aby si mal prístup na https://developers.facebook.com/apps/ s účtom, ktorý je adminom stránky.
