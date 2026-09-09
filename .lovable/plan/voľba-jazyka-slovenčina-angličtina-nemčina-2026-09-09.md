# Voľba jazyka: slovenčina, angličtina, nemčina

## Čo pribudne

- V hlavičke (na počítači aj na mobile) pribudne malý prepínač jazyka: SK / EN / DE.
- Novému návštevníkovi sa jazyk zvolí podľa nastavenia jeho prehliadača (nemecký → nemčina, iný cudzí → angličtina, inak slovenčina). Po prvom kliknutí sa jeho voľba zapamätá v prehliadači.
- Adresy stránok sa nemenia (/radar zostáva /radar).

## Čo bude preložené

1. Celé ovládanie webu: menu, tlačidlá, popisky, legendy máp, formuláre, chybové a prázdne stavy, profil, prihlásenie, návod na stránkach.
2. Automatické texty: automatické hlásenia (búrka, silný dážď, vietor, mráz, horúčava), texty upozornení v zvončeku a push správ. Tieto sa zobrazia v jazyku, ktorý má návštevník zvolený; push notifikácie podľa jazyka uloženého v profile.

## Čo zostane po slovensky

- Články, aktuality, SWSkopédia, textové predpovede a hlásenia od používateľov — píšu ich ľudia, prekladať sa nebudú.
- Obrázky na stiahnutie a príspevky na Facebook zostávajú v slovenčine.

## Postup prác

1. **Základ** – jednoduchý prekladový systém: tri slovníky (sk/en/de), poskytovateľ jazyka, funkcia `t()`, uloženie voľby, detekcia z prehliadača, prepínač v hlavičke. Nastavenie jazyka stránky (`lang`) pre vyhľadávače.
2. **Navigácia a spoločné prvky** – menu, pás máp, päta, zvonček, vyhľadávanie, prihlasovacie tlačidlá, cookie lišta.
3. **Úvodná stránka** – hero, Moje počasie, Tu a teraz, rekordy dňa, teplotná mapa, obľúbené stanice, obloha.
4. **Mapové stránky** – radar, zrážky, blesky, vietor, hlásenia (SK, CZ, AT aj „SK a okolie“): prepínače, legendy, popisy, formulár hlásenia, detaily stanice.
5. **Ostatné stránky** – teploty, predpoveď po okresoch, astronómia, diskusia, chat, profil, prihlásenie, právne stránky, detská sekcia (teória a kvízy sa preložia tiež).
6. **Automatické texty** – preklad šablón automatických hlásení a upozornení, výber jazyka podľa profilu pri push správach; v profile pribudne voľba jazyka notifikácií.
7. **Kontrola** – prejdenie kľúčových stránok v troch jazykoch, kontrola, či nikde nezostal nepreložený text a či sa nič nerozbilo.

## Technická poznámka

Ľahký vlastný i18n (React context + slovníky v `src/i18n/`, hook `useT()`), bez ďalšej knižnice. Kľúče podľa oblastí (`nav.*`, `home.*`, `map.*`, `report.*`, `auto.*`). Jazyk sa ukladá do `localStorage` (`sws.lang`) a do `profiles.lang` pre notifikácie. Serverové automatické texty dostanú jazykové varianty šablón.

Rozsah je veľký, preto ho budem odovzdávať po krokoch v poradí vyššie.
