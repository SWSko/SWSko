# Plán doplnení meteo stránky

## Cieľ
Pridať na stránku funkcie, ktoré prinesú najviac hodnoty pre návštevníkov pri zachovaní nízkych prevádzkových nákladov.

## Navrhované doplnenia

### 1. Regionálne meteo stránky pre SEO a používateľov
Vytvoriť automatické podstránky pre každý okres / kraj Slovenska, ktoré zobrazia aktuálne teploty z najbližších SHMÚ staníc a najnovšie komunitné hlásenia z daného regiónu.

```text
/swsko/pocasie/bratislava
/swsko/pocasie/kosice
/swsko/pocasie/zilinsky-kraj
...
```

- Každá stránka má unikátny meta title, description a H1.
- Využije existujúce dáta z `getSkObservations` a `listReports` — bez nových externých API volaní.
- Výsledok: lepšie zaindexovanie pre vyhľadávania typu "počasie Bratislava", "teploty Košice".

### 2. Rozšírené aktuálne meteo dáta zo SHMÚ staníc
Okrem teploty zobraziť aj vietor, vlhkosť a atmosférický tlak, ak sú dostupné v SHMÚ open-data súboroch.

- Rozšíriť typ `StationReading` a stanicovú tabuľku o `wind`, `humidity`, `pressure`.
- Dáta sa získavajú z rovnakého zdroja ako teploty, takže nevzniká ďalší externý volací náklad.
- Zobraziť v prehľadnej tabuľke na stránke `/pocasie` a v detaile stanice/okresu.

### 3. PWA push notifikácie pre aktívne počasie
Povoliť používateľom prihlásiť sa na notifikácie, keď admin publikuje novú predpoveď alebo keď pribudne významné komunitné hlásenie (napr. krupobitie, silná búrka) v ich vybranom kraji.

- Využiť existujúci PWA manifest a service worker.
- Notifikácie sa riadia z administrátorského rozhrania pri publikovaní predpovede / hlásenia.
- Používateľ si v profile vyberie kraj a zapne/vypne notifikácie.

## Čo NEBUDE súčasťou tejto fázy
- Automatické SHMÚ výstrahy (výstrahy boli nahradené manuálnymi predpoveďami adminov).
- Platený obsah / premium predplatné.
- Numerické modelové predpovede (GFS/ECMWF) — príliš náročné na dáta a výpočty v tejto fáze.

## Implementačný postup
1. Regionálne stránky — mapovanie okresy → najbližšie stanice + generovanie route param.
2. Rozšírené meteo dáta — parsovanie dodatočných polí zo SHMÚ JSON.
3. Push notifikácie — service worker subscription + admin trigger.
4. SEO a prelinkovanie — pridať odkazy na regionálne stránky do hlavičky/pätičky a na domovskú obrazovku.
