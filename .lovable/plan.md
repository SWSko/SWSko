# Prečo automatický príspevok nikto nevidí

Príspevok existuje (vidíš ho v Content), ale nedostal dosah. Pri postoch cez API to takmer vždy spôsobuje stav aplikácie na strane Facebooku, nie náš web: appka **SWS2** je v režime *Development*. Príspevky vytvorené appkou, ktorá nie je prepnutá do režimu *Live*, Facebook doručuje len ľuďom s rolou na stránke — pre ostatných fanúšikov sa vo feede vôbec nezobrazia. Preto ten istý obsah zverejnený ručne reakcie dostal.

Toto je zatiaľ najpravdepodobnejšia príčina, nie potvrdená — prvým krokom plánu je ju overiť priamo z Facebooku.

## Krok 1 — Overenie (spravím ja)

Cez Facebook API si vytiahnem údaje o poslednom automatickom príspevku a porovnám ich s ručným:
- či je príspevok označený ako publikovaný a verejný (`is_published`, `privacy`),
- kto je uvedený ako autor (`admin_creator` = appka SWS2),
- počet zobrazení (`insights: post_impressions_unique`).

Ak vyjde nulový dosah pri publikovanom a verejnom príspevku vytvorenom appkou, príčina je potvrdená.

## Krok 2 — Prepnutie appky do režimu Live (spravíš ty, 2 minúty)

Dám ti presný postup krok za krokom:
1. developers.facebook.com → appka **SWS2**
2. Vľavo hore prepínač **App Mode: Development → Live**
3. Facebook si vypýta URL zásad ochrany osobných údajov — použijeme `https://swsko.sk/gdpr` (stránku už máme) — a kategóriu appky.
4. Potvrdiť.

Toto nevyžaduje Business Portfolio ani App Review — publikovanie na vlastnú stránku vlastníkom appky je povolené aj bez schvaľovania.

## Krok 3 — Kontrolný test

Po prepnutí spustím v administrácii ručne jeden testovací príspevok a o niekoľko hodín skontrolujem jeho dosah cez API. Ak bude dosah normálny, hotovo.

## Ak by sa príčina nepotvrdila

Postupne preveríme ďalšie možnosti v tomto poradí:
- príspevok má nastavené obmedzené publikum (feed targeting) — odstránime,
- stránka má aktívne obmedzenie krajiny/veku,
- text/hashtagy vyhodnotené ako spam — skrátime a hashtagy dáme do prvého komentára.

## Technická poznámka

Náš kód posiela post cez `POST /{page-id}/photos` s `caption` a `source`, bez parametra `published=false` a bez targetingu, takže na strane webu nie je čo obmedzovať. Prípadná úprava (hashtagy do komentára cez `/{post-id}/comments`) by sa robila v `src/lib/facebook.server.ts` a `src/lib/daily-max-facebook.server.ts`.
