# Sprehľadnenie navigácie

Cieľ: rozdeliť preplnený `__root.tsx` (695 riadkov) na menšie súbory a spraviť z máp jednu prehľadnú položku v menu namiesto dnešnej skratky na `/zrazky`.

## Čo sa zmení pre používateľa

- V hlavnom menu bude položka **Mapy** rozbaľovacia (rovnako ako Počasie a Komunita) so zoznamom: Radar, Zrážky, Blesky, Vietor, Hlásenia — každá s krátkym popisom.
- Dnešný samostatný odkaz „Radar“ sa presunie pod Mapy, takže horné menu bude kratšie a prehľadnejšie.
- Na mobile bude Mapy rozbaľovacia skupina s rovnakým zoznamom.
- Skupina bude zvýraznená ako aktívna na ktorejkoľvek mapovej stránke.
- Pätička dostane rovnaké poradie odkazov (blok Mapy oddelený od blokov Počasie/Komunita), aby zodpovedala menu.
- Prepínač máp priamo na mapových stránkach (`MapTabs`) sa doplní o Radar, aby sa dalo prepínať medzi všetkými piatimi mapami.

Vzhľad, farby ani správanie hlavičky sa inak nemenia.

## Technické detaily

Nové súbory:

```text
src/components/layout/nav-config.ts   -> typy NavEntry/NavItem + pole NAV + MAP_PATHS + isLinkActive
src/components/layout/DesktopNav.tsx  -> desktopové menu (dropdowny)
src/components/layout/MobileNav.tsx   -> mobilné rozbaľovacie menu
src/components/layout/SiteHeader.tsx  -> hlavička vrátane auth časti a mobilného panela
src/components/layout/SiteFooter.tsx  -> pätička
```

`src/routes/__root.tsx` si ponechá len: `head()` metadáta, `RootShell`, `RootComponent`, `NotFoundComponent`, `ErrorComponent` a importy hlavičky/pätičky. Očakávaná veľkosť ~230 riadkov.

Zmena v `NAV`: dnešná dvojica `{ link "/radar" }` + `{ link "/zrazky", label "Mapy" }` sa nahradí jednou skupinou `Mapy` s piatimi položkami; `MAP_PATHS` sa rozšíri o `/radar`. `MapTabs.tsx` dostane piatu záložku Radar a mriežka sa upraví na 5 stĺpcov na mobile.

Žiadne zmeny v routách, dátach ani na backende — iba presun a preskupenie prezentačného kódu.
