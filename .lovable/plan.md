# Konsolidácia hlavného menu

Menu má teraz 12 odkazov v jednom rade, preto sa plné menu zobrazí až od šírky 1536 px a na menších obrazovkách je len dlhý zoznam v hamburgeri. Zlúčime odkazy do 4 zrozumiteľných skupín.

## Nová štruktúra

```text
Domov
Počasie   ▾   Aktuálne teploty · Predpovede · Historické záznamy (v rámci /pocasie)
Mapy      ▾   Radar · Blesky · Vietor · Hlásenia
Obloha
Komunita  ▾   Aktuality · SWSkopédia · Diskusia · Návod
```

Vpravo ostávajú ikony bez zmeny: vyhľadávanie, zvonček, obnovenie, Admin/Profil/Odhlásiť (resp. Prihlásiť sa).

Žiadne URL sa nemenia — všetky existujúce stránky ostávajú na rovnakých adresách, mení sa len ich zoskupenie v menu.

## Správanie

- Desktop: 5 položiek namiesto 12, rozbaľovacie ponuky s krátkym popisom pri každej položke. Vďaka menšiemu počtu položiek sa plné menu zobrazí už od 1024 px (dnes až od 1536 px), takže tablety a menšie notebooky dostanú riadne menu namiesto hamburgeru.
- Mobil: rovnaké skupiny ako nadpisy sekcií v hamburgeri, položky pod nimi — prehľadnejšie ako súčasný plochý zoznam.
- Aktívna sekcia sa zvýrazní aj na skupine (napr. na `/radar` svieti „Mapy“).
- Pätička ostáva bez zmeny (plný zoznam odkazov je tam vhodný pre SEO).

## Technické detaily

- V `src/routes/__root.tsx` nahradím plochý `NAV_LINKS` štruktúrou skupín (`label` + `items`).
- Desktopové rozbaľovanie cez existujúci shadcn `NavigationMenu` (alebo `DropdownMenu`, ak by kolidoval so `z-index` sticky hlavičky) — bez novej závislosti.
- Breakpoint `2xl:` v hlavičke sa zmení na `lg:`.
- Mobilné menu ostáva ako fixný overlay, len s nadpismi skupín.
