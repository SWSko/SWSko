# Čo by som doplnil ďalej

Web má dnes pokryté: predpovede, aktuality, SWSkopédiu, diskusiu, radar, blesky, vietor, hlásenia, teploty, push upozornenia, obrázkové exporty a admin. Nižšie sú návrhy, ktoré by najviac pomohli bežnému návštevníkovi. Vyber si, čo ideme robiť — nemusí to byť všetko.

## 1. Najväčší prínos pre používateľa

**Archív hlásení a udalostí**
Hlásenia dnes po 45 minútach miznú. Pridať prehľad „Čo bolo dnes / tento týždeň“ s mapou a filtrom podľa okresu a javu. Zároveň vzniká história, ktorú sa oplatí zdieľať a ktorá prináša návštevnosť z vyhľadávania.

**Detail stanice s grafom za 24 h**
Pri obľúbených staniciach a v tabuľke staníc pridať jednoduchý graf teploty a vetra za posledných 24 hodín. Dnes vidno len okamžitú hodnotu.

**Vyhľadávanie na stránke**
Jedno pole v hlavičke, ktoré prehľadá aktuality, SWSkopédiu, predpovede a stanice.

**Rýchly pohľad „Moje počasie“**
Na úvode karta pre domovský okres: aktuálna teplota, či prší/hrmí (z radaru a bleskov), aktívne hlásenia v okolí a najbližšia predpoveď — jedna odpoveď na otázku „aké je u mňa počasie“.

## 2. Vylepšenia toho, čo už máme

- **Zdieľanie článkov a predpovedí** — tlačidlo zdieľať + obrázkový náhľad (OG obrázok), aby odkaz na Facebooku vyzeral dobre.
- **Nastavenie tichých hodín pre push** — nedostávať upozornenia v noci, prípadne len pri červenom stupni.
- **Onboarding po registrácii** — krátky sprievodca: vyber okres, vyber obľúbené stanice, zapni upozornenia.
- **Prístupnosť a mobil** — kontrola veľkostí dotykových plôch, kontrastu a čitateľnosti máp na malých displejoch.
- **Prázdne a chybové stavy** — jednotné hlášky „žiadne hlásenia“, „dáta zo SHMÚ sú momentálne nedostupné“ namiesto prázdnych blokov.

## 3. Pre teba ako admina

- **Štatistiky** — počet hlásení za deň/týždeň, najaktívnejšie okresy, počet odberateľov push.
- **Moderovanie hlásení** — rýchle skrytie/zmazanie nesprávneho hlásenia priamo z mapy.
- **Prehľad automatiky** — kedy naposledy zbehli pollery (blesky, vietor, extrémy) a či nezlyhali.

## 4. SEO a nájditeľnosť

- Sitemap a robots.txt, štruktúrované dáta pre články.
- Vlastné OG obrázky pre články a predpovede.
- Stránky typu „Počasie okres X“ z archívu hlásení — dlhodobý zdroj návštevnosti.

## Technické poznámky

- Archív: nový stĺpec/tabuľka namiesto tvrdého mazania (`reports` presúvať do `reports_archive` v tom istom cleanup kroku), verejné čítanie cez server fn, nová routa `/archiv`.
- Graf stanice: história z `daily_temp_extremes` princípom rozšíriť o priebežné hodnoty (nová tabuľka `station_history`, plnená existujúcim pollerom), graf cez `recharts` (už v shadcn sade).
- Vyhľadávanie: jedna server fn s `ilike` cez články, encyklopédiu a lokálny zoznam staníc.
- Tiché hodiny: dve polia v profile, kontrola v `push-targeting.server.ts`.
- Štatistiky: read-only agregačné dopyty v `/admin`.

## Odporúčané poradie

1. Archív hlásení
2. Graf histórie stanice
3. Vyhľadávanie
4. Karta „Moje počasie“ na úvode
5. Admin štatistiky a SEO drobnosti
