## Čo je MySQL dump a ako ho získať

MySQL dump je súbor (zvyčajne `.sql`), ktorý obsahuje kompletnú kópiu databázy — tabuľky, stĺpce, indexy a všetky riadky (používatelia, články, encyklopédia, výstrahy...). Na WebSupport získaš dump najjednoduchšie cez ovládací panel:

1. Prihlásiš sa do WebSupport admina.
2. Nájdeš sekciu "Databázy" alebo "MySQL" → "phpMyAdmin".
3. Vyberieš databázu tvojej stránky.
4. Klikneš na záložku "Export" → "Custom" → označíš všetky tabuľky → formát "SQL".
5. Stiahneš súbor a ten mi sem pošleš (alebo mi pošleš prístupové údaje do phpMyAdmin, ak chceš, aby som to stiahol ja).

Alternatíva: ak máš SSH prístup na server, dump sa dá vytvoriť príkazom `mysqldump -u username -p database_name > sws_backup.sql`.

## Odpovede na tvoje otázky

- **Dáta z pôvodnej stránky**: Dump zatiaľ nemáš, ale vysvetlil som, ako ho získať. Hneď ako mi ho doručíš, presuniem obsah.
- **Cieľová doména**: Nová stránka pôjde na pôvodnú doménu. Toto sa nastaví až po dokončení a publikovaní (najprv ju dáme dokopy na Lovable preview).
- **Prihlasovanie používateľov**: Chceš preniesť pôvodné heslá. Spôsob závisí od hashovacieho algoritmu starej stránky — viac nižšie.

## Plán: Krok 2 — Aktuality, SWSkopédia a profily

### Cieľ
Nahradiť placeholder stránky `/aktuality` a `/encyklopedia` plnohodnotným obsahom, pripraviť databázu a základy používateľských profilov.

### Čo sa vytvorí

1. **Databázová schéma**
   - `articles` — novinky/aktuality (nadpis, perex, obsah, obrázok, kategória, stav, autor, publikované).
   - `encyclopedia_entries` — heslá SWSkopédie (nadpis, obsah, kategória, tagy, autor).
   - `categories` — spoločné kategórie pre aktuality aj encyklopédiu.
   - `profiles` — rozšírené údaje používateľa (zobrazovacie meno, avatar, bio).
   - `user_roles` — role (admin, moderator, user) podľa bezpečnostných pravidiel.
   - RLS politiky a GRANT prístupov pre anonymných/autentifikovaných používateľov.

2. **Migrácia dát z pôvodnej databázy**
   - Po obdržaní dumpu analyzujem štruktúru pôvodných tabuliek.
   - Vytvorím migračný skript, ktorý prenesie:
     - používateľov (s heslami, ak je to technicky možné),
     - články a encyklopedické heslá,
     - kategórie a odkazy na obrázky (ak sú uložené v databáze alebo na URL).
   - Staré ID sa zachovajú v pomocnom stĺpci, aby staré odkazy zostali funkčné.

3. **Prenos hesiel**
   - **Ak stará stránka používa PHP `password_hash()`**: heslá sa dajú preniesť priamo cez Supabase Auth Admin API (tieto hash funkcie podporuje).
   - **Ak stará stránka používa `md5` alebo iný vlastný hash**: budem musieť vytvoriť dočasný "most" — pri prvom prihlásení sa heslo overí starým algoritmom a zahashuje sa do moderného formátu. Používatelia, ktorí sa neprihlásia, môžu použiť obnovu hesla e-mailom.
   - **Ak hash nevieme prečítať**: ponúkneme používateľom obnovu hesla e-mailom.

4. **Frontend**
   - `/aktuality` — zoznam článkov s pagináciou, kategóriami a perexom.
   - `/aktuality/$slug` — detail článku s vlastnými meta tagmi.
   - `/encyklopedia` — prehľad hesiel s kategóriami a vyhľadávaním.
   - `/encyklopedia/$slug` — detail hesla s vlastnými meta tagmi.
   - Administrátorské formuláre na pridanie/editáciu článkov a hesiel (chránené pod rolou admin/moderator).
   - Hlavná stránka môže zobrazovať najnovšie aktuality.

5. **Autentifikácia a autorizácia**
   - Email/heslo prihlásenie + Google OAuth (predvolené v Lovable Cloud).
   - Pathless layout `_authenticated` pre chránené stránky (profil, admin).
   - Role-based kontrola pre admin/moderator časti.

### Čo potrebujem odo teba

- MySQL dump pôvodnej stránky (alebo prístup do phpMyAdmin).
- Zoznam, ktoré staré sekcie/obsah sú najdôležitejšie na prenos, ak chceš priorizovať.

### Čo sa zmení v preview

- `/aktuality` a `/encyklopedia` prestanú byť placeholder a začnú zobrazovať reálny obsah (najprv s ručne pridanými testovacími dátami, neskôr s prenesenými dátami).
- V hlavičke pribudne prihlásenie/odhlásenie a odkaz na profil.
- Detail článku/helsa bude mať vlastné SEO meta tagy pre zdieľanie.