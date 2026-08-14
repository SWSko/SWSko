Facebook prepojenie — dokončenie (appka SWS2)

## Kde si teraz
V Graph API Explorer máš appku **SWS2**, vybranú stránku **Severe Weather Slovakia o.z.** a tri správne oprávnenia: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`.

Pri teste `POST me/feed` prišla chyba „Príspevok je prázdny" (kód 197). To je **pozitívny výsledok** — Facebook token prijal a oprávnenia overil, len mu chýbal text príspevku. Publikovanie teda funguje. Zostáva zistiť Page ID a spraviť z tokenu trvalý.

## Bezpečnostné upozornenie
App ID a App Secret starej appky SWSko si poslal do chatu — sú prezradené. Pre appku SWS2 už App Secret nikam neposielaj; použiješ ho len sám v prehliadači v kroku 3.

## Krok 1 — Zistiť Page ID
1. V hornom riadku Exploreru nechaj `GET` a napíš do poľa: `me?fields=id,name`
2. Stlač **Submit**.
3. V ľavom paneli sa vypíše niečo ako:
   `{ "id": "123456789012345", "name": "Severe Weather Slovakia o.z." }`
4. To číslo je **Page ID** — odlož si ho.

Ak by sa vypísalo tvoje meno namiesto názvu stránky, znamená to, že v poli **User or Page** nie je vybraná stránka — prepni ju a token vygeneruj znova.

## Krok 2 — Dokončiť test publikovania (nepovinné)
Ak chceš mať istotu, že príspevok naozaj vyjde:
1. Metóda `POST`, cesta `me/feed`.
2. Vľavo klikni **+ Add parameter** a pridaj riadok: názov `message`, hodnota `test`.
3. Stlač **Submit** — teraz sa vráti `{"id": "..."}` a na stránke pribudne testovací príspevok, ktorý môžeš hneď zmazať.

Tento krok môžeš aj preskočiť — chyba 197 už potvrdila, že token má správne práva.

## Krok 3 — Spraviť z tokenu trvalý
Token z Exploreru platí len pár hodín. Postup:
1. V Meta for Developers otvor **SWS2 → App Settings → Basic** a skopíruj **App ID** a **App Secret**.
2. V prehliadači otvor (dosaď svoje hodnoty):
   `https://graph.facebook.com/v22.0/oauth/access_token?grant_type=fb_exchange_token&client_id=APP_ID&client_secret=APP_SECRET&fb_exchange_token=TOKEN_Z_EXPLORERU`
3. Dostaneš dlhodobý token (60 dní).
4. Over, čo je to za token — otvor:
   `https://graph.facebook.com/v22.0/me?fields=id,name&access_token=DLHODOBY_TOKEN`
   - Ak sa vypíše **názov stránky** (Severe Weather Slovakia o.z.), je to už **Page token** a si hotový — tento token použijeme.
   - Ak sa vypíše **tvoje meno**, je to používateľský token, pokračuj bodom 5.
5. Len pre používateľský token: `https://graph.facebook.com/v22.0/me/accounts?access_token=DLHODOBY_TOKEN` — v odpovedi nájdi stránku a pri nej pole `access_token`, to je Page token.

### Prečo prišla chyba „nonexisting field (accounts)“
Tvoj token je **Page token** (v Exploreri máš v poli *User or Page* vybranú stránku). Zoznam `/me/accounts` existuje len pre používateľský token — na stránke také pole nie je. Chyba teda neznamená problém s právami: znamená, že Page token už máš a krok s `/me/accounts` preskočíš.

## Krok 4 — Uloženie do aplikácie
Otvorím ti bezpečný formulár, kam vložíš:
- `FB_PAGE_ID` — číslo z kroku 1
- `FB_PAGE_ACCESS_TOKEN` — trvalý Page token z kroku 3

Tieto hodnoty už neposielaj do chatu, formulár ich uloží priamo zašifrované.

## Krok 5 — Čo doplním v kóde
1. **Tlačidlo „Otestovať prepojenie“** v `/admin/suhrn` — overí token cez Graph API a zobrazí názov prepojenej stránky, bez publikovania.
2. **Serverová funkcia** `testFacebookConnection` v `facebook.functions.ts` + helper v `facebook.server.ts`.
3. **Aktualizovaná nápoveda** v admin UI — nahradí zastaraný postup týmto návodom vrátane správnych oprávnení.
4. **Zrozumiteľné chybové hlášky** — pri expirovanom tokene sa zobrazí „Token vypršal, vygeneruj nový podľa návodu“ namiesto surovej chyby z Facebooku.
5. **Zápis chýb do `job_runs`** pri nočnom automatickom zverejnení, aby sa dalo dohľadať, prečo príspevok prípadne nevyšiel.

## Krok 6 — Ostrý test
Vygenerujeme denný súhrn so zapnutým prepínačom „Zverejniť na Facebook“ a skontrolujeme, či sa príspevok objavil na stránke aj či sa uložilo `fb_post_id`.

## Ak by krok 3 zlyhal
Meta niekedy pri neoverených appkách blokuje výmenu tokenu. V tom prípade pridám do adminu tlačidlo „Zdieľať na Facebook“, ktoré otvorí bežný FB dialóg s predvyplneným odkazom — zverejníš jedným klikom ručne, bez tokenov.