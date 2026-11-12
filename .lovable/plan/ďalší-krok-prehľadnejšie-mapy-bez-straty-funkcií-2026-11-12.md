# Ďalší krok: prehľadnejšie mapy bez straty funkcií

## Navrhovaný rozsah
1. Zjednotiť rozloženie a spoločné ovládanie stránok Radar, Vietor a Zrážky: rovnaké umiestnenie výberu mapy, nadpisu, načítavania a zdieľania.
2. Ponechať existujúce adresy aj priame odkazy. Radar zachová výber zdroja a animáciu; vietor hodnoty, smer a exporty; zrážky radar aj staničné úhrny s výberom obdobia a sťahovaním.
3. Existujúcu spoločnú mapu ponechať dostupnú. Nezameniť ňou špecializované mapy, kým nemá všetky ich možnosti.
4. Skontrolovať zobrazenie a prepínanie na telefóne aj počítači, načítanie skutočných údajov a zachovanie sťahovania.

## Čo sa nemení
- Farby, identita webu, zdroje údajov, výpočty a upozornenia.
- Chat aj Diskusia zostávajú; jazykový prepínač zostáva.
- Hranice štátov ani okresov sa nezjednodušujú.
- Prihlasovanie, staré migračné nástroje a databáza sa v tomto kroku nemenia.

## Technické riešenie
- Vytvoriť spoločný rámec stránok máp a opakovane ho použiť v existujúcich stránkach; ponechať ich vlastné mapové vykresľovanie a dátové načítanie.
- Zachovať samostatné titulky, popisy, meranie návštev a odkazy každej stránky.
- Použiť existujúce ovládacie prvky a farebné tokeny; zabrániť vodorovnému pretečeniu na mobile.

## Overenie
- Radar: načítanie snímky a zmena času.
- Vietor: stanice, hodnoty, smer a dostupné exporty.
- Zrážky: prepnutie radar/stanice, výber obdobia a export.
- Mobilné aj desktopové zobrazenie bez prekrývania; kontroly exportov vyžadujú prihlásený administrátorský účet.