# Zjednodušenie menu: samostatný Radar a zbalené Mapy

## Cieľ
Upraviť hlavnú navigáciu tak, aby Radar bol samostatná položka v menu a ostatné mapy boli dostupné cez jednu skupinu „Mapy“. Na každej mapovej stránke zostane dlaždicový prepínač MapTabs.

## Zmeny
1. **Upraviť navigáciu v `src/routes/__root.tsx`**
   - Oddeliť Radar do samostatného `link` záznamu (`{ kind: "link", to: "/radar", label: "Radar" }`).
   - Skupina „Mapy“ obsahuje už len Zrážky, Blesky, Vietor a Hlásenia.
   - Poradie v menu: Domov → Počasie → Radar → Mapy → Astronómia → Komunita.
   - Ponechať aktívny stav (highlight) pre Radar aj pre zvyšné mapy.

2. **Ponechať `MapTabs` nezmenený**
   - Dlaždice na každej mapovej stránke stále umožňujú rýchle prepínanie medzi všetkými piatimi mapami.
   - Prípadne zvýrazniť na dlaždiciach, že Radar je „hlavná“ mapa.

3. **Kontrola konzistencie**
   - Overiť, že mobilná aj desktopová verzia menu používajú rovnakú štruktúru `NAV` poľa.
   - Skontrolovať, či odkazy v pätičke alebo inde nevedú na zmenené rozloženie.

## Čo sa nemení
- URL zostávajú: `/radar`, `/zrazky`, `/blesky`, `/vietor`, `/hlasenia`.
- `MapTabs` komponent ostáva na všetkých mapových stránkach.
- Stránky a ich funkcionalita sa nemenia.
