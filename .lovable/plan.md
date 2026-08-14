Facebook automatické zdieľanie — návod krok po kroku (bez Business Portfolio)

## Bezpečnostné upozornenie (urob hneď)
App Secret a token si poslal do chatu, takže sú prezradené. Po dokončení nastavenia:
- Meta for Developers → SWSko → Settings → Basic → **Reset App Secret**.
- Nový secret už nikam neposielaj — vloží sa len do bezpečného formulára na secrets.

## Prečo doteraz nefungoval Graph API Explorer
V Exploreri boli pridané staré oprávnenia `manage_pages` a `pages_show_list`, ktoré Meta v novších verziách API premenovala. Business Portfolio na toto **nepotrebuješ** — stačí, že si admin stránky.

## Návod krok po kroku

### Krok 1 — Správne oprávnenia v Graph API Explorer
1. Otvor Graph API Explorer.
2. Vpravo hore **Meta App** = SWSko.
3. V sekcii **Permissions** zmaž `manage_pages`, ak tam ostalo.
4. Cez **Add a Permission** pridaj presne tieto tri:
   - `pages_show_list`
   - `pages_manage_posts`
   - `pages_read_engagement`
5. Klikni **Generate Access Token** a v okne Facebooku potvrď prístup k stránke Severe Weather Slovakia.

### Krok 2 — Prepnutie na Page token
1. V rozbaľovacom poli **User or Page** vyber **Page Access Token** → Severe Weather Slovakia.
2. Explorer vygeneruje token pre stránku (nie pre teba ako používateľa).
3. Do políčka s dotazom napíš `me?fields=id,name` a stlač **Submit** — vypíše sa **Page ID** a názov stránky. Toto ID si odlož.

### Krok 3 — Predĺženie platnosti tokenu
Token z Exploreru platí len pár hodín. Predĺžime ho na trvalý:
1. V prehliadači otvor adresu (dosaď svoje hodnoty):
   `https://graph.facebook.com/v22.0/oauth/access_token?grant_type=fb_exchange_token&client_id=APP_ID&client_secret=APP_SECRET&fb_exchange_token=KRATKY_TOKEN`
2. Dostaneš dlhodobý používateľský token (60 dní).
3. Ním zavolaj: `https://graph.facebook.com/v22.0/me/accounts?access_token=DLHODOBY_TOKEN`
4. V odpovedi nájdeš stránku a pri nej `access_token` — **tento je trvalý Page token**.

### Krok 4 — Uloženie do aplikácie
Cez bezpečný formulár uložíš:
- `FB_PAGE_ID` — číselné ID stránky z kroku 2
- `FB_PAGE_ACCESS_TOKEN` — trvalý Page token z kroku 3

### Krok 5 — Overenie
V admin sekcii Denný súhrn sa objaví hláška, že Facebook je prepojený, a odomkne sa prepínač „Zverejniť na Facebook“.

## Čo doplním v kóde
1. **Tlačidlo „Otestovať prepojenie“** v `/admin/suhrn` — zavolá Graph API a overí, či token funguje a ku ktorej stránke patrí, bez toho, aby čokoľvek zverejnilo.
2. **Nová serverová funkcia** `testFacebookConnection` v `facebook.functions.ts` + helper v `facebook.server.ts`.
3. **Prepísaná nápoveda** v admin UI — nahradí súčasný zastaraný postup týmto návodom vrátane správnych názvov oprávnení.
4. **Zrozumiteľnejšie chybové hlášky** — ak token expiruje, admin uvidí „Token vypršal, vygeneruj nový podľa návodu“ namiesto surovej chyby z Facebooku.
5. **Zápis chyby do `job_runs`** pri nočnom automatickom zverejnení, aby si vedel dohľadať, prečo prípadne príspevok nevyšiel.

## Ak by krok 3 zlyhal
Meta niekedy pri neoverených aplikáciách blokuje výmenu tokenu. V takom prípade pridám do admin rozhrania tlačidlo „Zdieľať na Facebook“, ktoré otvorí bežný Facebook dialóg s predvyplneným odkazom a textom — zverejníš jedným klikom ručne, bez tokenov a bez appky.