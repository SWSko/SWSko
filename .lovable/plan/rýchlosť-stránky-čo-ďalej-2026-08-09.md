# Rýchlosť stránky + čo ďalej

## Kde sme dnes (overené v kóde)

Dobré veci, ktoré už fungujú:
- Mapy (radar, blesky, vietor, hlásenia) sa načítavajú až na svojej stránke, nie vopred — úvodná stránka nenesie ich váhu.
- Automatické obnovovanie dát je rozumne nastavené (hlásenia a flash 5 min, teploty 10 min, denné extrémy 30 min) a na pozadí sa nič neobnovuje.
- Na serveri je zdieľaná vyrovnávacia pamäť pre dáta zo SHMÚ, takže pri väčšom počte návštevníkov nerastie počet volaní von.

Čo stránku ešte spomaľuje:
1. Úvodná stránka nemá žiadne dáta pripravené zo servera — Flash news, extrémy aj obľúbené stanice sa doťahujú až po načítaní v prehliadači, takže vidno prázdne miesta.
2. Písmo Inter sa sťahuje z Google Fonts až po CSS, čo pri mobilnom pripojení posúva prvé vykreslenie.
3. Ikonky značiek na radare sa ťahajú z cudzieho servera (unpkg.com) namiesto z našej stránky.
4. Zvonček s notifikáciami sa pýta servera na každej stránke, aj keď je používateľ odhlásený.
5. Nemáme merateľné čísla — všetko sú odhady, chýba jedno reálne meranie.

## Návrh — 1. časť: zrýchlenie (bez zmeny vzhľadu)

- Predpripraviť dáta úvodnej stránky na serveri (Flash news + teplotné extrémy), aby sa zobrazili okamžite pri načítaní.
- Nahradiť prázdne miesta počas načítavania kostrami (skeleton), aby stránka „neposkakovala“.
- Načítať písmo Inter vopred a s `display=swap`, aby text bol viditeľný hneď.
- Ikony značiek dať do vlastných súborov namiesto sťahovania z unpkg.
- Zvonček nedotazovať, keď nie je nikto prihlásený.
- Odmerať skutočný výsledok (veľkosť balíčkov + rýchlosť vykreslenia) pred a po.

## Návrh — 2. časť: čo pridať (na výber)

- **História počasia stanice** — jednoduchý graf teploty/vetra za 24 h pri obľúbených staniciach.
- **Vyhľadávanie na stránke** — jedno pole na články, SWSkopédiu a stanice.
- **Mapa na úvodnej stránke** — malý náhľad aktuálnych hlásení s odkazom na plnú mapu.
- **Archív hlásení** — hlásenia dnes miznú po 45 minútach; uchovať ich a mať prehľad „čo bolo dnes / tento týždeň“.
- **Zdieľanie na sociálne siete** — obrázkový export už máme pri hláseniach, bleskoch aj vetre; pridať tlačidlo „zdieľať“ aj pre články.
- **Štatistiky pre admina** — koľko hlásení, odkiaľ, najaktívnejšie okresy.

## Technické detaily

- `src/routes/index.tsx`: pridať `loader` s `ensureQueryData` pre flash news a extrémy, komponenty prepnúť na `useSuspenseQuery` (rovnaké kľúče ako dnes).
- `src/routes/__root.tsx`: `rel=preload` + `display=swap` pre Google Fonts, prípadne presun na jeden `link` s `preconnect` (už existuje).
- `src/components/RadarMap.tsx`: `L.Icon.Default.mergeOptions` ukázať na lokálne assety namiesto `unpkg.com`.
- `src/components/NotificationBell.tsx`: `enabled: !!user` v `useQuery`.
- Meranie: produkčný build + Lighthouse cez Playwright, výsledky pred/po.
