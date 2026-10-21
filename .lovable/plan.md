# Smer vetra vo všetkých štátoch + rovnaká mapa vetra ako na Slovensku

Na schválenie — môžeš vybrať len niektoré body.

## 1. Smer vetra na slovenskej mape vetra
- Pri každej stanici malá šípka ukazujúca, kam fúka vietor (podľa SHMÚ), vedľa čísla nárazu.
- Smer aj v okne po kliknutí na stanicu (napr. „SZ, 315°").

## 2. Mapa vetra pre CZ, AT, PL, HU rovnaká ako na Slovensku
- Namiesto len krúžkov nad 54 km/h: číselné značky s nárazom pri každej stanici, zvýraznenie silnejších nárazov, ďalšie stanice pri priblížení, obnova rovnako často ako zdroj dovolí.
- K tomu šípka smeru vetra.
- Zoznam najsilnejších nárazov so smerom.

## 3. Smer vetra všade, kde sa zobrazuje vietor
- Detail stanice (všetky štáty), „Moje počasie", „Tu a teraz", hodinová predpoveď okresov — pri rýchlosti vetra doplniť smer (šípka + skratka S/SV/V…).

## 4. Smer v sťahovaných obrázkoch vetra (voliteľné)
- Malá šípka pri čísle na hodinovom a dennom obrázku nárazov. Denné maximá: smer v čase maximálneho nárazu.

## Obmedzenia
- Smer zobrazíme len tam, kde ho stanica naozaj posiela; inak bez šípky.
- Česko, Rakúsko, Poľsko a Maďarsko obnovujú dáta zriedkavejšie (10–60 min) než SHMÚ, takže „posledných 10 minút" tam bude znamenať posledné dostupné meranie.

## Technické detaily
- `StationReading.windDir` už existuje; doplniť ho vo všetkých zdrojoch (ČHMÚ, GeoSphere, IMGW, HungaroMet, SHMÚ).
- Spoločná komponenta šípky a funkcia `dirLabel(deg)` (16 smerov).
- `CountryWindMap` prepracovať na rovnaké značky ako `WindMap`.
