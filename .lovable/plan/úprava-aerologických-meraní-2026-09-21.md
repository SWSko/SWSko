# Úprava aerologických meraní

## Čo opravím

- Opravím orientáciu veterných zástaviek: údaje zo sondáže udávajú smer, **odkiaľ** vietor fúka, preto bude driek zástavky smerovať k tomuto smeru. Teraz je otočený o 180° opačne.
- Skontrolujem rovnakú meteorologickú konvenciu aj v hodografe, aby sa diagram a zástavky navzájom zhodovali.

## Vzhľad podľa priloženého vzoru

- Diagram dostane svetlé, tlačiteľné pozadie podobné prílohe: veľký Skew‑T vľavo, veterné zástavky pri jeho pravom okraji, hodograf a parametre v pravom stĺpci.
- Hore bude názov stanice a presný termín merania; pri osiach budú jasné jednotky a pribudne zrozumiteľná legenda teploty, rosného bodu a dráhy častice.
- Na telefóne zostane obrazovka čitateľná: hlavný diagram bude mať stabilný pomer a pravý stĺpec sa presunie podň.

## Stiahnutie obrázka

- Pridám tlačidlo „Stiahnuť obrázok“.
- Vytvorí jeden ostrý PNG obrázok v rozložení podľa prílohy: titulok, Skew‑T, hodograf, najdôležitejšie parametre, stručné vyhodnotenie a zdroj dát.
- Obrázok bude mať značku Severe Weather Slovakia a bude vhodný na ďalšie zdieľanie bez snímky obrazovky.

## Automatické vyhodnotenie pod meraním

- Pod grafmi pribudne textový blok „Vyhodnotenie merania“ vytvorený priamo z nameraných hodnôt, nie všeobecný text.
- Zhrnie stabilitu a možnosť konvekcie, vlhkosť/suchosť vrstiev, prízemnú inverziu, približnú hladinu mrazu, strih vetra a smer prúdenia v spodných a vyšších hladinách.
- Uvedie oblasť, pre ktorú je stanica reprezentatívna, a upozorní, že ide o bodové meranie.

## Porovnanie s ostatnými sondážami

- Pre rovnaký termín sa na pozadí načítajú najbližšie dostupné stanice zo súčasného zoznamu.
- Text porovná vybranú sondáž najmä s 2–3 najbližšími dostupnými meraniami: či je vzduch stabilnejší/nestabilnejší, vlhší/suchší a či sa zhoduje prúdenie a strih vetra.
- Ak susedná sondáž pre termín chýba, analýza to povie a nebude si domýšľať údaje.

## Technické detaily

- Výpočty a text budú deterministické z nameraných profilov; nejde o AI predpoveď.
- Server vráti aj porovnávacie profily rovnakého termínu a využije existujúcu 30-minútovú pamäť, aby sa zdroj zbytočne nezaťažoval.
- Export použije samostatné kreslenie do canvasu vo vysokom rozlíšení, takže nebude závislý od veľkosti obrazovky.
- Bez zmien v databáze.

## Overenie

- Porovnám orientáciu zástaviek s konkrétnymi hodnotami smeru v zdrojových dátach.
- Overím načítanie, vyhodnotenie a stiahnutie PNG na počítači aj telefóne.
