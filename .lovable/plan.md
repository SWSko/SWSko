# Body E a F — teplotný trend a predpovedané upozornenie na búrku

## Odpoveď na tvoju otázku k bodu F

Máš pravdu, čiastočne to už funguje. Overil som `src/lib/push-targeting.server.ts`:

- Ak má používateľ nastavený domovský okres, notifikácia mu príde z jeho okresu **aj zo všetkých priamo susediacich okresov** (`okresWithNeighbors`).
- Platí to pre búrky, hlásenia aj vietor. Kto má zapnuté „Búrky z celého Slovenska“, dostane všetko.

Rozdiel oproti bodu F je v tom, **kedy** upozornenie príde:

- **Dnes (reaktívne):** búrka už musí byť v tvojom alebo susednom okrese. V susednom okrese môže byť aj taká, ktorá od teba odchádza preč — dostaneš zbytočné upozornenie. A ak sa blíži zo vzdialenejšieho okresu, dozvieš sa o nej až tesne pred príchodom.
- **Bod F (predpovedané):** použije sa už existujúci výpočet búrkových buniek (`storm-cells.ts` počíta stred bunky a smer pohybu z radaru + výbojov). Ak bunka mieri na tvoju polohu, príde upozornenie s predstihom aj vtedy, keď je ešte dva okresy ďaleko — a naopak, keď od teba odchádza, nepošle sa nič.

Ak ti stačí to, čo je dnes, bod F pokojne vynecháme. Nižšie je návrh, ak chceš aj predikciu.

## E. Trend teploty pri staniciach

Pri každej stanici ukázať zmenu za poslednú hodinu, napríklad „+1,8 °C za hodinu“ so šípkou hore/dole a farbou (oteplenie / ochladenie / bez zmeny).

- Zdroj dát: tabuľka `station_history`, ktorá už merania ukladá — nové zbieranie netreba.
- Kde sa zobrazí: v detaile stanice, v bubline na teplotnej mape a v paneli obľúbených staníc na úvodnej stránke.
- Prah: zmena menšia než 0,3 °C sa berie ako „bez zmeny“, aby nešumeli senzory.

## F. Upozornenie „búrka sa blíži k tebe“

Rozšírenie súčasného upozornenia o odhad pohybu bunky.

- Pri každom cykle sledovania bleskov sa pre každú búrkovú bunku vezme jej stred a smer pohybu a odhadne sa poloha o 30 minút dopredu.
- Ak predpovedaná dráha pretne domovský okres používateľa, príde upozornenie typu „Búrka sa blíži — dorazí približne o 25 minút, postupuje na SV“.
- Ak bunka od okresu odchádza (vzdialenosť rastie), upozornenie sa nepošle — tým sa odfiltrujú dnešné zbytočné notifikácie zo susedného okresu.
- Ochrana pred spamom: pre jednu bunku a jeden okres najviac jedno upozornenie za 60 minút; rešpektujú sa tiché hodiny aj existujúci prepínač notifikácií.
- V profile pribudne prepínač „Upozorniť vopred, keď sa búrka blíži“, aby si to vedel vypnúť.

## Technická poznámka

- E: nová serverová funkcia, ktorá vráti teplotu spred hodiny pre zoznam staníc, a malý komponent so šípkou. Bez zmeny databázy.
- F: rozšírenie `lightning.server.ts` o predikciu polohy bunky, pomocná tabuľka pre záznam už odoslaných predpovedaných upozornení (kvôli limitu opakovania) a jeden nový stĺpec v profile pre prepínač.

## Otázka pred realizáciou

Pri bode F: má nové predpovedané upozornenie **nahradiť** dnešné upozornenie zo susedného okresu, alebo majú fungovať obe vedľa seba?
