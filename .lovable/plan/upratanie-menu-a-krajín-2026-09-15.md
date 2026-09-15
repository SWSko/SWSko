# Upratanie menu a krajín

Menu má dnes 5 takmer identických rozbaľovačiek (Počasie SK, CZ, AT, PL, HU), každá so 6–7 rovnakými položkami. Spolu je to cez 40 odkazov, ktoré sa líšia len krajinou. Návrh: krajina sa nebude voliť v menu, ale jedným prepínačom v hlavičke — menu potom ostane krátke a rovnaké pre všetkých.

## Nová hlavička

```text
[Menu] [logo]        SK ▾        [hľadanie · zvonček · motív · jazyk · obnoviť · účet]
------------------------------------------------------------------------
Radar · Zrážky · Blesky · Vietor · Hlásenia          (pás máp zvolenej krajiny)
```

- Vedľa loga pribudne prepínač krajiny (SK / CZ / AT / PL / HU) s vlajkou a skratkou.
- Prepínač si pamätá voľbu (rovnaký zdroj ako prepínač na úvodnej obrazovke) a je previazaný s adresou stránky: keď si na `/cz/radar`, ukazuje CZ; keď prepneš na AT, prejdeš na `/at/radar`, teda na tú istú tému v inej krajine.
- Pás máp pod hlavičkou ostáva a riadi sa zvolenou krajinou (už dnes to tak funguje).
- Pás máp sa bude zobrazovať aj na mapových stránkach (dnes sa tam skryje), aby bol prechod medzi mapami vždy na jeden klik.

## Nové menu (namiesto 12 položiek s 5 krajinovými skupinami)

```text
Domov
Počasie      ▾  Aktuálne teploty · Predpovede · Predpoveď okresov
Mapy         ▾  Radar · Zrážky · Blesky · Vietor · Hlásenia
Európa       ▾  Radar Európy · SK a okolie
Obloha
Aktuality
Komunita     ▾  SWSkopédia · Chat · Diskusia · Návod · Pre deti
```

- Položky v „Počasie" a „Mapy" vedú do práve zvolenej krajiny — žiadne duplicitné krajinové vetvy.
- Pre krajiny, kde niektorá stránka nedáva zmysel, sa položka jednoducho nezobrazí.
- Na mobile rovnaké skupiny, prepínač krajiny je hore v paneli menu aj v hlavičke.

## Čo sa nemení

- Žiadna adresa sa nemení, všetky existujúce stránky ostávajú (`/radar`, `/cz/radar`, `/at/pocasie`, …), takže odkazy zvonku aj vyhľadávače fungujú ďalej.
- Pätička ostáva s plným zoznamom odkazov vrátane všetkých krajín (dobré pre vyhľadávače).
- Obsah stránok, dáta ani upozornenia sa nemenia.

## Technické detaily

- `src/components/layout/nav-config.ts`: `NAV` sa zmení na funkciu `navFor(country)` — jedna skupina „Počasie" a „Mapy" generovaná cez `countryPath(country, …)`; päť `nav.weatherXX` skupín sa odstráni. Ostanú `MAP_LINKS` per krajina.
- Nový `src/components/layout/CountrySwitcher.tsx` (dropdown nad `COUNTRY_LIST`), stav z `useHomeCountry` + `countryFromPath`; pri zmene mapuje aktuálnu cestu na ekvivalent v novej krajine (tabuľka dvojíc `/pocasie` ↔ `/cz/pocasie` …), inak ide na domovskú stránku krajiny.
- `SiteHeader.tsx`: vloženie prepínača, zrušenie podmienky `onMapPage` pre `MapBar`.
- `DesktopNav.tsx` a `MobileNav.tsx` berú `navFor(country)` namiesto konštanty `NAV`.
- i18n: nepoužité kľúče `nav.cz.* / nav.at.* / nav.pl.* / nav.hu.*` sa odstránia, pribudne `nav.maps`, `nav.europe`, `common.country`.
- Overenie v prehliadači (Playwright) na mobile aj počítači, prechod medzi krajinami na mapových stránkach.
