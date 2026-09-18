# Aby sa ľudia radi vracali — body 1 a 3

## Bod 1: Upozornenia ako návratový kanál

**Ponuka zapnúť upozornenia bez registrácie**
- Nenápadný pruh v spodnej časti obrazovky (nie modálne okno): „Chceš vedieť o búrke vo svojom okrese?" — tlačidlá Zapnúť / Nateraz nie.
- Zobrazí sa pri druhej návšteve alebo po ~20 sekundách, po zavretí sa už mesiac neukazuje (uložené v localStorage).
- Po kliknutí prebehne štandardné povolenie notifikácií a odošle sa testovacie upozornenie „Upozornenia sú zapnuté".

**Súhrn v profile**
- Nový blok hore v profile: „Dostávaš: búrky v okrese Piešťany, silný vietor, hlásenia z okolia" — čitateľný zoznam podľa aktuálneho nastavenia.
- Tlačidlo „Poslať testovacie upozornenie", aby človek hneď videl, že to funguje.

## Bod 3: Živý pás „čo sa deje práve teraz" na úvodnej stránke

- Jeden vodorovný pás priamo pod hlavičkou na úvodnej stránke, obnovuje sa každé 2 minúty:
  - najbližšia búrka / počet výbojov za posledných 15 min a kde
  - najsilnejší náraz vetra za 10 min (stanica + km/h)
  - najteplejšie a najchladnejšie miesto práve teraz
  - najvyšší úhrn zrážok za hodinu
  - najnižšia dohľadnosť (hmla), ak je pod 1 000 m
- Každá položka je klikateľná na príslušnú mapu alebo sekciu.
- Pri pokoji sa ukáže „Celé Slovensko je pokojné" + najteplejšie/najchladnejšie miesto.
- Položky sa prispôsobia zvolenej krajine (SK/CZ/AT/PL/HU) — kde údaj nie je k dispozícii, položku neukážeme.

## Technické poznámky

- `PushPrompt.tsx`: nová komponenta, stav v localStorage (`sws.push.prompt`), využíva existujúce zapojenie `push_subscriptions`; v profile nová sekcia s čítaním existujúcich `notif_*` stĺpcov + serverová funkcia na testovacie upozornenie cez existujúce `selectSubscribers`.
- `LiveStrip.tsx`: nová komponenta v `index.tsx` nad `HomeMyWeather`; dáta z už existujúcich funkcií (`listLiveGusts`, blesky cez `useLightning`/`listStrikesInBox`, pozorovania SHMÚ, úhrny zrážok) — bez nových tabuliek a bez spomalenia úvodnej stránky (načíta sa v prehliadači, nie serveri).
- Texty vo všetkých troch jazykoch (SK/EN/DE).

## Overenie

- `bunx tsgo --noEmit` bez chýb.
- Kontrola v prehliadači: úvodná stránka na počítači aj mobile — pás sa zobrazí a kliky fungujú; ponuka upozornení sa ukáže podľa pravidiel a po zapnutí dorazí testovacie upozornenie.
