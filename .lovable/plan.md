# Ďalšie vylepšenia SWS — administrácia diskusie, navigácia, porovnanie miest

Cieľom je doplniť zázemie pre komunitu (moderovanie diskusie), zprehľadniť hlavnú navigáciu a pridať jednu používateľskú funkciu, ktorá zvýši angažovanosť.

## 1. Admin panel pre moderovanie diskusie

Dnes existuje verejná časť `/diskusia`, ale admin nemá priamo v aplikácii nástroj na správu tém a príspevkov. Pridáme novú sekciu pod `/admin/diskusia`.

### Čo sa spraví
- Vytvorí sa nová trasa `src/routes/_authenticated/admin.diskusia.index.tsx` — prehľad tém s vyhľadávaním, stavom (uzamknuté/pripnuté) a počtom príspevkov.
- Vytvorí sa `src/routes/_authenticated/admin.diskusia.$slug.tsx` — detail témy so zoznamom príspevkov, kde moderátor môže:
  - zmazať príspevok,
  - uzamknúť/odomknúť celú tému,
  - pripnúť/odpripnúť tému,
  - upraviť nadpis/popis témy.
- Do `src/lib/discussion.functions.ts` sa pridajú chránené server funkcie (`deletePost`, `deleteTopic`, `updateTopic`, `toggleTopicLock`, `toggleTopicPin`) s kontrolou `has_role(auth.uid(), 'admin')` alebo `moderator`.
- Rozšíri sa tabuľka `discussion_topics` o stĺpce `is_locked boolean default false` a `is_pinned boolean default false` (migrácia s GRANT a RLS aktualizáciou).
- Verejná trasa `diskusia.index.tsx` bude zobrazovať pripnuté témy hore a uzamknuté označené ikonkou zámky.
- Pridá sa odkaz „Diskusia“ do admin dashboardu `src/routes/_authenticated/admin.index.tsx`.

### Úspech
- Moderátor/admin vidí všetky témy a príspevky, môže ich upravovať a mazať bez toho, aby šiel do databázy.
- Verejná diskusia reflektuje pripnutie/uzamknutie.

## 2. Prehľadná hlavná navigácia (refactor `__root.tsx`)

`src/routes/__root.tsx` má teraz 695 riadkov a mieša SEO, autentifikáciu, desktopovú aj mobilnú navigáciu. Znižuje to prehľadnosť a komplikuje úpravy.

### Čo sa spraví
- Vytvorí sa `src/components/layout/SiteHeader.tsx` — desktop + mobilná navigácia, vyhľadávanie, notifikácie, profil, admin odkaz.
- Vytvorí sa `src/components/layout/SiteFooter.tsx` — pätička, právne odkazy, PWA odkazy.
- Vytvorí sa `src/lib/nav-config.ts` — centrálna definícia navigačných skupín (Počasie, Mapy, Aktuality, Komunita, Astronómia), aby sa mobilné a desktopové menu držali z jedného zdroja.
- Aktualizuje sa `__root.tsx` tak, aby používal nové komponenty a obsahoval len root layout, providery, SEO meta a chybové stavy.
- Mapy sa rozdelia do jasnejšej skupiny: `/radar` a `/zrazky` zostanú spolu, `/blesky`, `/vietor` a `/hlasenia` sa buď zobrazia ako samostatné položky, alebo sa pridá dropdown „Mapy“ so všetkými piatimi — podľa toho, čo lepšie zapadne do šírky menu.

### Úspech
- `__root.tsx` klesne pod 150 riadkov.
- Mobilné a desktopové menu majú rovnaké odkazy z jedného configu.
- Používateľ rýchlejšie nájde konkrétnu mapu.

## 3. Porovnanie obľúbených miest

Na úvodnej stránke a/alebo stránke `/pocasie` sa pridá malý panel, ktorý porovná aktuálne údaje z obľúbených staníc používateľa.

### Čo sa spraví
- Vytvorí sa komponent `src/components/FavoritePlacesCompare.tsx` — tabuľka/karty s obľúbenými mestami, teplotou, vetrom, vlhkosťou, zrážkami a trendom šípky za poslednú hodinu.
- Použije sa existujúci `useFavoriteStations` hook a `station-trends.functions.ts` pre trendy.
- Vloží sa do `src/routes/index.tsx` pod „Moje počasie“ alebo do `src/routes/pocasie.tsx` ako samostatná sekcia.
- Ak používateľ nemá nastavené obľúbené miesta, zobrazí sa výzva s odkazom na profil.

### Úspech
- Prihlásený používateľ vidí na jednom mieste aktuálne počasie vo všetkých svojich obľúbených lokalitách.
- Neprihlásený používateľ vidí výzvu na registráciu/nastavenie miest.

## 4. Technické detaily

- **Tabuľky/migrácia:** `discussion_topics` + `is_locked`, `is_pinned`; GRANT na `authenticated` a `service_role`; RLS politiky pre admin/moderator update/delete.
- **Server funkcie:** `src/lib/discussion.functions.ts` — middleware `requireSupabaseAuth`, kontrola role cez `public.has_role`.
- **Komponenty:** `DataTable`, `ConfirmButton` z existujúcich UI prvkov; nové `AdminDiscussionList`, `AdminDiscussionDetail`.
- **Refactor:** `__root.tsx` → `SiteHeader`, `SiteFooter`, `nav-config.ts`; žiadne zmeny v routing alebo funkcionalite, len presun kódu.
- **Testy:** pridá sa prvý test `src/lib/geo-utils.test.ts` (vitest) pre kontrolu výpočtu vzdialeností a okresov — ako základ pre budúcu testovaciu sadu.

## Postup
1. Migrácia `discussion_topics` + RLS.
2. Server funkcie pre moderovanie.
3. Admin trasy `/admin/diskusia`.
4. Refactor `__root.tsx` → `SiteHeader`, `SiteFooter`, `nav-config.ts`.
5. Komponent `FavoritePlacesCompare` a jeho zaradenie na domov/stránku počasia.
6. Prvý test `geo-utils`.
7. Build a vizuálna kontrola.

## Čo nebude súčasťou tejto fázy
- Generovanie sociálnych obrázkov (zostáva v backlogu).
- Veľký refaktor `src/lib` do podsúborov (zostáva v backlogu).
- Čistenie legacy migrácie používateľov (zostáva v backlogu, kým nepotvrdíš, že všetci už prešli).
