# Sprehľadnenie menu s dôrazom na mapy

Mapy zostanú samostatné a plne viditeľné — nič sa neschová do rozbaľovačky. Sprehľadní sa iba zvyšok menu.

## Nová hlavička (dva riadky)

```text
Riadok 1:  [logo]  Domov · Počasie ▾ · Astronómia · Aktuality · Komunita ▾      [hľadanie 🔍 · zvonček · obnoviť · Admin/Profil/Návod/Odhlásiť]
Riadok 2 (mapový pás):  Radar · Zrážky · Blesky · Vietor · Hlásenia
```

- Druhý riadok je samostatný „mapový pás“ pod hlavičkou, viditeľný na každej stránke — päť samostatných odkazov s ikonami, žiadne dropdowny.
- Pás je súčasťou sticky hlavičky, takže mapy sú dostupné na jeden klik odkiaľkoľvek.
- Aktívna mapa je zvýraznená (rovnaký štýl ako dnešný `MapTabs`).
- Na mobile je pás vodorovne posuvný riadok ikon s popiskom — vždy viditeľný, netreba otvárať hamburger.
- Zoskupené ostávajú len nemapové sekcie: **Počasie** (Aktuálne teploty, Predpovede, Súhrny dňa) a **Komunita** (SWSkopédia, Diskusia, Návod).

## Ďalšie drobnosti

- V hamburger menu na mobile budú mapy tiež ako samostatná sekcia hore (nie zbalená skupina).
- `MapTabs` na mapových stránkach sa doplní o Radar (dnes tam chýba), aby prepínač obsahoval všetkých päť máp; keďže mapový pás je v hlavičke, `MapTabs` ostáva ako sekundárny prepínač na stránke.
- Pätička dostane mapy ako vlastný blok „Mapy“ oddelený od ostatných sekcií.

## Technické detaily

`src/routes/__root.tsx` (695 riadkov) sa rozdelí na:

```text
src/components/layout/nav-config.ts   -> NAV (nemapové položky), MAP_LINKS (5 máp + ikony), isLinkActive
src/components/layout/DesktopNav.tsx  -> horný riadok (2 dropdowny + linky)
src/components/layout/MapBar.tsx      -> mapový pás (desktop aj mobil)
src/components/layout/MobileNav.tsx   -> obsah hamburgeru
src/components/layout/SiteHeader.tsx  -> hlavička + auth časť
src/components/layout/SiteFooter.tsx  -> pätička
```

V `__root.tsx` ostane len `head()`, `RootShell`, `RootComponent`, `NotFound` a `ErrorComponent` (~230 riadkov). Žiadne zmeny URL, dát ani backendu.
