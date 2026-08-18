# Svetlý a tmavý režim s prepínačom

Web dostane druhú, svetlú tému a v hlavičke prepínač. Pri prvej návšteve sa režim zvolí podľa nastavenia zariadenia, po prepnutí si voľbu web zapamätá.

## Svetlá paleta „Studená oceľová“

- Pozadie stránky: svetlomodrošedá `#eef3f8`
- Karty, hlavička, menu: biela `#ffffff`
- Akcent (odkazy, tlačidlá, zvýraznenia): tmavšia modrá `#0f6ea8` (kontrastná verzia dnešnej `#5dade2`)
- Text: takmer čierna modrá `#101a24`, sekundárny text jemnejšia šedá
- Okraje a oddeľovače: jemné šedomodré linky namiesto dnešných svetlých na tmavom
- Výstražné farby (červená, oranžová, zelená) sa doladia tak, aby na bielej ostali čitateľné

## Prepínač

- Malá ikona slnko/mesiac v hlavičke vedľa lupy a zvončeka (na mobile v tom istom riadku, aby bola vždy po ruke).
- Tri stavy nie sú potrebné: klik prepína svetlý ↔ tmavý; ak používateľ nikdy neklikol, riadi sa systémom.
- Voľba sa ukladá lokálne v prehliadači a nastaví sa ešte pred vykreslením stránky, takže pri načítaní nebliká.

## Mapy

Radar, blesky, zrážky, hlásenia aj teplotné mapy dostanú v svetlom režime svetlý podklad:
- svetlý podkladový kanvas namiesto tmavomodrého,
- tmavšie obrysy okresov a tmavé popisky, aby boli čitateľné,
- farby javov (búrka, dážď, vietor, teploty) ostávajú rovnaké — sú dostatočne sýte na oboch podkladoch.

Exportované obrázky na Facebook/Instagram ostávajú v tmavom dizajne — sú to samostatné grafiky a nemenia sa.

## Widget

`/widget/radar` ostáva riadený vlastným parametrom `?dark=1`; pridá sa len to, že bez parametra sa prispôsobí zvolenej téme webu.

## Technické detaily

- `src/styles.css`: dnešné `:root` premenné sa presunú pod `.dark`, do `:root` prídu hodnoty svetlej palety, vrátane `--map-surface`, `--gradient-hero`, `--shadow-glow` a `--shadow-elegant`. Variant `dark` už v projekte existuje (`@custom-variant dark (&:is(.dark *))`).
- Nový `src/components/ThemeToggle.tsx` + malý hook na čítanie/ukladanie voľby (`localStorage`, kľúč `sws-theme`) a sledovanie `prefers-color-scheme`.
- Inline skript v `src/routes/__root.tsx` (v `<head>`), ktorý pred hydratáciou nastaví triedu `dark` na `<html>` — zabráni bliknutiu a hydration mismatchu. Zároveň sa aktualizuje `theme-color` meta.
- Mapové komponenty (`RadarStaticMap`, `PrecipMap`, `LightningMap`, `ReportsMap`, `WindMap`, `StationDayExtremesMap`, `TemperatureMap`) používajú token `--map-surface`, takže stačí zmena tokenu; doladia sa len farby obrysov a popiskov okresov, ktoré sú dnes ladené na tmavé pozadie.
- Prejde sa zvyšok komponentov na natvrdo zapísané farby (`text-white`, `bg-black` — je ich málo, hlavne `RadarTuningPanel` a dialógy) a nahradia sa tokenmi.
- Bez zásahu do databázy, dát a serverovej logiky.

## Náhľady

Po odsúhlasení naraz nasadím svetlú tému a pošlem screenshoty úvodnej stránky, radaru a hlásení v oboch režimoch na porovnanie.
