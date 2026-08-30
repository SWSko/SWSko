# Detská sekcia „Počasie pre deti“ (7–10 rokov)

Nová samostatná časť webu na `/deti`, písaná jednoduchým jazykom, s obrázkami a kvízom. Ostáva súčasťou SWS (rovnaké menu, pätička, prihlásenie), ale má vlastný veselší, svetlejší vzhľad, väčšie písmo a menej textu na obrazovku — aby to zvládli deti aj učiteľky na tabuli/projektore.

## Štruktúra

```text
/deti                      úvod – dlaždice tém, „Pre učiteľky“, kvíz
/deti/burka                Búrka
/deti/dazd                 Dážď a povodeň
/deti/vietor               Vietor
/deti/krupy                Krúpy
/deti/sneh-mraz            Sneh, ľad a mráz (návrh navyše)
/deti/horucava             Horúčava a slnko (návrh navyše)
/deti/hmla                 Hmla (návrh navyše, krátka téma)
/deti/kviz                 Kvíz zo všetkých tém
/deti/pre-ucitelky         Podklady na hodinu + tlač
```

## Ako vyzerá jedna téma

Každá téma má rovnakú stavbu, aby sa deti vedeli zorientovať:

1. **Čo to je** – 2–3 vety polopate (napr. „Búrka je veľký mrak, v ktorom sa bijú kúsky ľadu. Z toho vznikne elektrina — blesk.“)
2. **Ako to vzniká** – jednoduchý postup v 3–4 krokoch s ikonami (teplo → para stúpa → mrak rastie → blesk a hrom).
3. **Zaujímavosť** – jedno „wow“ číslo (napr. hrom počuješ neskôr, lebo zvuk je pomalší ako svetlo; pravidlo počítania sekúnd).
4. **Čo robiť vonku** – zoznam „ÁNO“ (zelené) a „NIE“ (červené) kartičiek s ikonou.
5. **Čo robiť doma / v interiéri** – to isté.
6. **Krátky kvíz k téme** (3–5 otázok) s okamžitou spätnou väzbou a vysvetlením správnej odpovede.
7. Prepojenie na „veľký“ web: odkaz na radar / blesky / SWSkopédiu pre zvedavé deti a učiteľku.

## Kvíz

- Otázky s výberom z 3 možností, veľké tlačidlá, farebná odozva (správne/nesprávne + jednoveté vysvetlenie).
- Na konci výsledok („Vedel si 8 z 10 — si malý meteorológ!“) a tlačidlo skúsiť znova.
- Dva režimy: kvíz jednej témy a veľký kvíz zo všetkých tém (náhodné poradie).
- Bez prihlásenia, výsledok sa neukladá do databázy (žiadne osobné údaje detí) — len v prehliadači.

## Pre učiteľky

- Krátky opis, čo sa dieťa na hodine naučí (ciele), odporúčaný vek a dĺžka (~20–30 min na tému).
- Otázky na diskusiu v triede a jednoduchý pokus (napr. „mrak vo fľaši“, „blesk z balóna“).
- Tlačová verzia stránky (Ctrl/Cmd+P) — čitateľná čiernobielo, bez menu, aby sa dala rozdať ako pracovný list.
- Odkaz na kvíz na premietanie.

## Obrázky

Ku každej téme 1 veľká hlavná ilustrácia (detský, priateľský štýl — nie strašidelný) + malé ikony ku krokom vzniku a k pravidlám ÁNO/NIE. Ilustrácie vygenerujem, ikony použijem z už používanej sady.

## Zaradenie do menu

Nová položka v skupine **Komunita** v hlavnom menu: „Pre deti — počasie zrozumiteľne, kvíz a podklady pre školy“, plus odkaz v pätičke a dlaždica na úvodnej stránke.

## Technické poznámky

- Statický obsah v jednom dátovom súbore `src/lib/kids-content.ts` (typované témy, pravidlá, otázky) — jedna šablóna route `deti.$tema.tsx` vykreslí všetky témy, takže pridanie novej témy je zmena jedného poľa.
- Bez databázy a bez server funkcií; obsah je súčasťou buildu, teda rýchly a dobre indexovateľný.
- Vlastné SEO `head()` pre každú tému (titulok, popis, og), JSON-LD `LearningResource`, doplnenie do `sitemap.xml`.
- Vzhľad cez existujúce dizajnové tokeny + niekoľko nových „kids“ tokenov v `src/styles.css` (žiadne natvrdo písané farby), rešpektuje svetlý aj tmavý režim.
- Stav kvízu v React state + `localStorage`, žiadne cookies navyše.

## Návrh poradia

1. Kostra `/deti` + téma Búrka (kompletná ukážka na schválenie vzhľadu a jazyka)
2. Dážď, Vietor, Krúpy
3. Kvíz naprieč témami + stránka pre učiteľky
4. Doplnkové témy (sneh/mráz, horúčava, hmla) a ilustrácie
