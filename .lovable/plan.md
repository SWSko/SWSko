# Videá minulého počasia z máp

## Cieľ
Na stránkach Radar, Vietor, Tlak a Teplota vzduchu umožniť iba administrátorom pripraviť a stiahnuť video za vybrané minulé obdobie. Nepoužívať budúce modelové predpovede ani AI na dopĺňanie meraní.

## Overené podklady
- Stránka Vietor má nárazy a smer vetra; stránka Tlak aktuálny tlak a hodinovú zmenu.
- Ukladanie staníc zapisuje teplotu, vietor, nárazy, smer aj tlak do station_history.
- Pri overení 28. 12. sú v histórii údaje od 26. 12. 18:20 UTC do 28. 12. 18:30 UTC pre 95 staníc. Pokrytie sa líši: 27 064 hodnôt nárazov, 5 864 teplôt, 3 106 tlakov a 5 863 smerov vetra. Samotná existencia riadkov nezaručuje úplnosť jednotlivých časov.
- Radarové obrázky majú v kóde nastavené uchovávanie dva dni. Úplnosť radarového archívu treba pred realizáciou overiť.

## Postup realizácie
1. **Overiť dostupnosť a videoformát.** Skontrolovať radarové snímky a pokrytie staníc po časoch. Na krátkej sekvencii overiť MP4 v prehliadači na počítači a mobilnom Chrome. Ak MP4 nie je podporované, jasne ponúknuť WebM, nie premenovaný súbor. Bez súhlasu neposielať podklady na externú službu.
2. **Spoločné ovládanie.** Na štyroch mapách pridať administrátorské tlačidlo „Stiahnuť video“. Dialóg obsahuje obdobie od–do v slovenskom miestnom čase, dostupnú oblasť, pomer strán a rýchlosť prehrávania. Ponúknuť poslednú 1, 3, 6, 12 a 24 hodín a vlastný rozsah v dostupnej histórii; neúplné rozsahy jasne označiť.
3. **Radar.** Animovať skutočné snímky vo vybranom rozsahu. Zachovať výrez, podklad a radarovú legendu. Neextrapolovať radar do budúcnosti. Chýbajúci snímok nevydávať za radar bez zrážok.
4. **Stanice.** Pripraviť snímky teploty vzduchu, nárazov/smeru vetra a tlaku z historických meraní. Predvolene používať 10-minútové časové kroky. Staničný bod zobraziť len pri dostatočne blízkom meraní; chýbajúcu hodnotu nenahrádzať nulou ani aktuálnou hodnotou. Hodinovú zmenu tlaku vypočítať iba pri dostupných oboch meraniach.
5. **Dizajn a náhľad.** Použiť značkový vzhľad SWS s logom, názvom, legendou a časom merania na každej snímke. Ponúknuť štvorec 1080 × 1080, Story 1080 × 1920 a široký formát 1920 × 1080. Pripraviť zmrazenú sekvenciu: náhľad aj stiahnuté video používajú rovnaké obdobie a dáta. Video má prehrávanie, zastavenie, priebeh prípravy a zrušenie. Až hotové video sprístupní tlačidlo na stiahnutie.
6. **Prístup a overenie.** Overovať administrátorskú rolu aj pri žiadosti o exportné podklady, nielen skryť tlačidlo. Bežný používateľ ani moderátor export nedostane. Otestovať časové hranice, medzery, jednotky, čas v SR a nemennosť výberu. Skutočne stiahnuť a prehrať výsledné súbory zo všetkých štyroch máp; skontrolovať telefón aj počítač a odmietnutie neoprávneného volania.

## Technické riešenie
- Spoločný browser-safe výber historických snímok a spoločný vykresľovač rámu videa; oddelené adaptéry pre radar a staničné veličiny.
- Historické podklady čítať cez role-checked serverovú funkciu, filtrované na rozsah a veličinu, po dávkach bez načítania celej tabuľky. Zachovať aktuálne verejné mapy a existujúce pravidlá upozornení.
- Video zostavovať v prehliadači, prednostne podporovaným MP4 enkóderom; kompatibilitu overiť ako prvú. Nenahrávať animáciu zo živej pohybujúcej sa mapy, ale kresliť pevne zvolené snímky.
- Kódovanie oddeliť od ovládania stránky a obmedziť pamäť spracovaním snímok postupne. Dlhší rozsah vzorkovať explicitne, bez vymýšľania medzisnímok.
- Žiadna nová AI služba, plánovaná úloha ani rozšírenie uchovávania dát v tomto rozsahu. Export na požiadanie môže spotrebovať Lovable Cloud pri čítaní podkladov; kódovanie využije zariadenie administrátora.

## Mimo rozsahu
Dlhodobý archív, modelové video predpovede, automatické publikovanie na sociálne siete a platené externé renderovanie. Historické snímky, ktoré nie sú dostupné, spätne nevyrábať.
