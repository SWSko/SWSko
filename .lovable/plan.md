# Návrhy vylepšení + nájdené chyby

## Čo som našiel v kóde a v behu automatických úloh

**1. Blesky sa v noci nezbierajú (chyba)**
Automatický zber bleskov beží podľa plánu `* 8-21 * 4-9 *` — teda len od 10:00 do 23:59 miestneho času a len apríl–september. Nočné búrky (00:00–10:00) sa nezaznamenajú: chýbajú body na mape bleskov, nevzniknú automatické hlásenia o búrke a používatelia nedostanú notifikáciu. Riešenie: zbierať nepretržite (prípadne v zime s nižšou frekvenciou).

**2. Tabuľka záznamov o úlohách rýchlo rastie**
Za 3 dni pribudlo cez 7 000 riadkov (samotný zber bleskov 5 040). Chýba mazanie starých záznamov. Riešenie: automaticky mazať záznamy staršie než 14 dní a úspešné „prázdne“ behy neukladať.

**3. Facebook úlohy bežia každú hodinu naprázdno**
Denné maximá aj nočné minimá sa volajú každú hodinu a 23× z 24 sa len ukončia s „nie je ten správny čas“. Funguje to, ale zbytočne zaťažuje log. Riešenie: naplánovať ich na presnú hodinu a hodinové volanie nechať len ako záložné.

**4. Staré zlyhania sú už opravené**
Chyby pri generovaní obrázka (WASM) sa po poslednej oprave už neopakujú — posledné behy sú v poriadku.

## Návrhy na doplnenie

**A. Upozornenie na výpadok dát aj mimo úvodnej stránky**
Banner o zastaraných meraniach je len na úvode; na stránkach máp a teplôt chýba.

**B. Prehľad zdravia systému v admine**
Jednoduchá stránka: kedy naposledy prebehla každá automatická úloha, či skončila úspešne a posledná chyba — bez nutnosti pýtať sa ma.

**C. Notifikácia pri nočnej búrke v obľúbenom okrese**
Nadväzuje na opravu č. 1 — dnes v noci nefunguje vôbec.

**D. Archív denných súhrnov**
Prehľadná stránka „Súhrny dňa“ s kalendárom, aby sa staršie súhrny nestrácali medzi aktualitami.

**E. Rebríčky a zaujímavosti**
Automatické „TOP 10 najteplejších/najchladnejších miest dňa“ a mesačné rekordy na stránke počasia.

**F. Automatický príspevok na FB pri silnej búrke**
Keď vznikne automatické hlásenie o búrke s mapou, dá sa rovnako uverejniť ako denné maximá.

**G. Vyhľadávanie a filtrovanie hlásení**
Filter podľa javu a okresu nad mapou hlásení.

## Technická poznámka
Body 1–3 sú úpravy plánovača (cron) a serverových hookov; body A–G sú nové komponenty a serverové funkcie v existujúcom štýle projektu.

## Ďalší krok
Napíš, ktoré body (1–4, A–G) chceš spraviť — urobím len tie.
