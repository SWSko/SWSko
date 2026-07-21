Plán importu dát z pôvodnej MySQL databázy do novej Lovable Cloud aplikácie

Cieľ: Preniesť dáta zo súboru `swsko.sql` do existujúcich a nových tabuliek v Supabase, pričom sa zachovajú pôvodné heslá a čo najviac obsahu.

Fáza 1 – Príprava a analýza dát
- Preskúmať úplný obsah dumpu: zoznam všetkých tabuliek, vzťahy, kľúče, enumy.
- Namapovať staré tabuľky na nové schémy:
  - `aktuality` → `articles`
  - `swskopedia_articles` → `encyclopedia_entries`
  - `predpovede_pocasia` → `forecasts` (transformácia JSON štruktúry)
  - `pouzivatelia` → `auth.users` + `profiles` + `user_roles`
  - `hlasenia` → nová tabuľka `reports`
  - `diskusne_temy`, `diskusne_odpovede`, `chat_spravy` → odložiť na neskôr
  - `meteostanice`, `meteostanice_merania` → odložiť na neskôr
- Vytvoriť skript, ktorý dump prečíta a pripraví dáta na vloženie.

Fáza 2 – Doplnenie schémy
- Vytvoriť novú tabuľku `reports` pre hlásenia:
  - id, created_at, updated_at
  - typ_javu (enum), lokalita, text, obrazok_url, lat, lon
  - author_id (FK na auth.users), author_name (prechodný záložný názov)
  - upvotes, downvotes
- Pridať GRANTy a RLS politiky (verejnosť číta publikované, písať iba vlastník/admin).
- Upraviť existujúcu tabuľku `profiles` (alebo vytvoriť pomocné polia) pre:
  - `legacy_id` (pôvodné ID používateľa z MySQL)
  - `legacy_password_hash` (dočasné uloženie bcrypt hesla)
  - `domaci_okres`, `domaca_obec`, `notification_preferences`, `report_count`
- Upraviť `forecasts` tak, aby zvládla JSON štruktúru z pôvodnej `predpovede_pocasia`.

Fáza 3 – Import článkov, encyklopédie a predpovedí
- Extrahovať dáta z `aktuality` a vložiť ich do `articles`:
  - nadpis → title
  - text_aktualita → content
  - obrazok_url → image_url (s prefixom z pôvodnej domény, ak bude dostupný)
  - autor → author_name
  - cas_pridania → created_at
  - kategoria → category / slug
  - slug vygenerovať, ak je NULL
- Extrahovať dáta zo `swskopedia_articles` do `encyclopedia_entries`.
- Extrahovať dáta z `predpovede_pocasia` do `forecasts`:
  - Rozparsovať JSON, uložiť title, text, image, author, detaily.
  - Zjednodušiť na jeden záznam = jedna predpoveď.
- Skontrolovať, že import prebehol správne pomocou read_query.

Fáza 4 – Import používateľov a migrácia hesiel
- Pre každého používateľa z `pouzivatelia`:
  - Vytvoriť záznam v `auth.users` cez `supabaseAdmin.auth.admin.createUser()` s:
    - email, email_confirmed: true
    - dočasným heslom (random, ktoré používateľ nevie)
  - Vytvoriť záznam v `profiles` s pôvodným menom, okresom, obcou, štatistikami a `legacy_id`.
  - Dočasne uložiť pôvodný bcrypt hash do `profiles.legacy_password_hash` (bezpečne, server-side only).
  - Používateľom s `je_admin = 1` prideliť rolu `admin` do `user_roles`.
- Implementovať prechodný prihlasovací mechanizmus:
  - Pri prihlásení server funkcia najprv skontroluje, či používateľ má `legacy_password_hash`.
  - Ak áno, overí zadané heslo proti pôvodnému bcrypt hashu pomocou čistej JS knižnice `bcryptjs` (funguje v edge Workers).
  - Ak heslo sedí, aktualizuje sa Supabase heslo na zadané heslo a vymaže `legacy_password_hash`.
  - Následne sa používateľ prihlási normálne cez Supabase Auth.
- Týmto spôsobom používatelia prejdú na nový systém bez toho, aby si museli resetovať heslo.

Fáza 5 – Import hlásení (reports)
- Vytvoriť mapovanie `autor_id` (MySQL) → nové `auth.users.id` (Supabase) cez `legacy_id` v profiles.
- Vložiť dáta z `hlasenia` do `reports`:
  - typ_javu, lokalita, text, obrazok_url, lat, lon, upvotes, downvotes
  - author_id podľa mapovania, author_name ako záloha
  - cas_pridania → created_at
- Verejná stránka `/hlasenia` (alebo `/reports`) zobrazí mapu a zoznam.

Fáza 6 – Obrázky a uploady
- Dump obsahuje odkazy `uploads/...`, ale nie samotné súbory.
- Ak používateľ dodá zložku `uploads/` z pôvodného servera, nahrajeme obrázky do Supabase Storage bucketu a prepíšeme URL v článkoch/hláseniach/predpovediach.
- Ak `uploads/` nebude dostupný, odkazy zostanú s pôvodnou doménou alebo sa nahradia placeholderom.

Fáza 7 – Overenie a finalizácia
- Skontrolovať počty importovaných riadkov v každej tabuľke.
- Otestovať prihlásenie aspoň jedného používateľa s prechodným heslom.
- Skontrolovať verejné zobrazenie článkov, encyklopédie, predpovedí a hlásení.
- Prejsť build a TypeScript check.

Otvorené otázky na potvrdenie pred začatím:
1. **Obrázky**: Môžeš k tomuto dumpu pripojiť aj zložku `uploads/` z pôvodného webu? Bez nej zostanú staré odkazy alebo placeholder.
2. **Rozsah**: Chceš importovať všetko, alebo stačí teraz: články, SWSkopédia, používatelia, predpovede a hlásenia? (Diskusia, chat, meteostanice, odznaky – neskôr.)
3. **Hlásenia**: Chceš verejnú stránku `/hlasenia` so zoznamom + mapou, alebo len importovať dáta a UI dorobiť neskôr?

Technické detaily:
- Použijem `supabase--insert` na vloženie dát (nie migráciu, lebo ide o data operations, nie schema).
- Na heslo použijem `bcryptjs` (pure JS, edge-safe) a prechodný stĺpec `legacy_password_hash`.
- Na spracovanie SQL dumpu použijem Python v sandboxe a vložím riadky cez insert tool.