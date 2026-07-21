# Kde sme a čo zostáva

## Hotové (Fáza 1 + 2)

- Dizajn systém: tmavá modrá téma, hlavička, päta, responzívne menu
- Prihlasovanie: e-mail + Google, prihlásený stav v hlavičke
- Verejné sekcie: Aktuality (zoznam + detail), SWSkopédia (zoznam + detail)
- Administrácia: články + heslá encyklopédie (CRUD)
- Profil používateľa (základný)
- Databáza: `articles`, `encyclopedia_entries`, `categories`, `profiles`, `user_roles` s RLS

## Čo ešte chýba

### 1. Import starých dát (blokované)
Bez tohto zostane web prázdny.
- Potrebujem od teba **MySQL dump** z websupport.sk (export cez phpMyAdmin → Export → SQL → Stiahnuť). Bez neho neviem preniesť články, encyklopédiu, používateľov a heslá.
- Po dodaní: preskúmam štruktúru, namapujem na nové tabuľky, prenesiem obsah + heslá (bcrypt/MD5 detekcia).

### 2. Výstrahy (`/vystrahy`)
Kľúčová funkcia pôvodného webu.
- Tabuľka `warnings` (typ javu, úroveň, región, platnosť od/do, popis)
- Verejný zoznam aktívnych výstrah + archív
- Administrácia (vytvorenie/úprava/expirácia)
- Farby podľa úrovne (žltá/oranžová/červená)

### 3. Radar a mapy (`/radar`)
- Integrácia Leaflet + OpenStreetMap
- Vrstvy: zrážkový radar (napr. RainViewer API), blesky, satelit
- Sneh (samostatná podstránka alebo prepínač vrstvy)

### 4. Predpoveď počasia
- Napojenie na Open-Meteo alebo podobné bezplatné API
- Výber lokality, denná/hodinová predpoveď

### 5. Komunita / sociálne funkcie
- Komentáre pod článkami a heslami
- Nahlasovanie pozorovaní (fotky búrok, krúp) — vyžaduje storage bucket
- Verejné profily používateľov (`/profil/$username`)

### 6. Administrátorský panel
- Prehľad: kategórie, používatelia, role
- Prideľovanie rolí (admin/editor/user)
- História zmien

### 7. Drobnosti a leštenie
- Bohatší editor obsahu (aktuálne obyčajný textarea) — napr. Markdown alebo TipTap
- Upload obrázkov do Cloud Storage namiesto URL
- Vyhľadávanie naprieč obsahom
- Prenos na tvoju pôvodnú doménu (nastavíme cez Project Settings → Domains)

## Návrh ďalšieho kroku

Odporúčam ísť takto (od najhodnotnejšieho k detailom):

1. **Výstrahy** — je to jadro značky "Severe Weather"
2. **Radar** — vizuálne najpôsobivejšie, rýchla výhra
3. **Import starých dát** — hneď ako pošleš MySQL dump
4. **Komunita + upload obrázkov**
5. **Predpoveď + admin panel**

Napíš mi, čím chceš pokračovať — alebo pošli MySQL dump a spravím import prv.
