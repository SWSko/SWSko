# Plán vylepšení SWS

Štyri schválené oblasti, každá sa dá nasadiť samostatne.

## 1. Časová os / prehrávanie máp
- Do máp Hlásenia, Blesky a Zrážky pribudne spodná lišta s posuvníkom pre posledné hodiny.
- Tlačidlo Prehrať prechádza snímkami (krok 10 min pri hláseniach/bleskoch, 5 min pri zrážkach) s možnosťou pauzy a rýchlosti 1x/2x.
- Pri posune v čase sa mapa prepne do „historického“ režimu s viditeľným štítkom času; návrat na „teraz“ jedným klikom.
- Export obrázka rešpektuje zvolený čas.

## 2. Denný súhrn počasia ako článok
- Každý večer sa automaticky vytvorí článok so zhrnutím dňa: najvyššia a najnižšia teplota s miestom, počet hlásení podľa javov, počet bleskov, najsilnejší náraz vetra a úhrn zrážok.
- Článok sa uloží priamo medzi Aktuality do kategórie „Počasie“, s automatickým nadpisom a dátumom.
- Admin ho môže pred alebo po zverejnení upraviť či zmazať; ak sa deň nezmestí (žiadne dáta), článok sa nevytvorí.
- Voliteľné: notifikácia o novom súhrne pôjde len tým, čo majú zapnuté upozornenia na aktuality.

## 3. Výkon, rýchlosť a offline režim
- Vrstvy máp (Leaflet, grafy, export) sa načítajú až keď sú potrebné — rýchlejšie prvé otvorenie na mobile.
- Kešovanie odpovedí (teploty, hlásenia, blesky) s krátkou platnosťou, aby sa opakované prepínanie máp nenačítavalo odznova.
- Offline režim PWA: naposledy načítané teploty a hlásenia zostanú viditeľné bez signálu, s upozornením „údaje z <čas>“.
- Zmenšenie obrázkov v článkoch a lazy-loading v zoznamoch.

## 4. Prístupnosť a SEO
- Kontrola kontrastu textu, ovládanie klávesnicou vo všetkých dialógoch a mapách, popisy pre ikonové tlačidlá.
- Jedna hlavná oblasť obsahu na stránku a správne nadpisy.
- Štruktúrované dáta (článok, organizácia, drobečková navigácia) a doladenie náhľadov pri zdieľaní na FB/X.
- Doplnenie chýbajúcich popisov a titulkov na podstránkach máp.

## Technické poznámky
- Časová os potrebuje historické čítanie hlásení/bleskov/zrážok cez server funkcie s parametrom `at` a krátku retenciu snímok v DB.
- Denný súhrn beží ako cron poller (podobne ako extrémy teplôt), zapisuje do tabuľky `articles` s kategóriou Počasie a príznakom automatického pôvodu.
- Výkon: dynamické importy máp, TanStack Query cache + persist do localStorage, rozšírenie service workeru o stale-while-revalidate.
