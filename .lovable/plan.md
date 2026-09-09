# Česko — kompletná funkcionalita (obnova každých 30 minút)

Cieľ: Česko dostane to isté, čo má dnes Slovensko — aktuálne teploty a vietor zo staníc, radar, blesky, predpoveď po okresoch, hlásenia, mapy a exporty obrázkov. Všetky české dáta sa budú obnovovať **raz za 30 minút**.

## Čo som naživo overil (dnes ráno)

- ČHMÚ `opendata.chmi.cz` je verejné, bez registrácie a bez kľúča.
- **Radar:** kompozit `composite/maxz` v tom istom formáte ODIM_H5 ako SHMÚ (`T_PABV23_C_OKPR_...hdf`), nové snímky priebežne. Náš existujúci radarový kód sa dá znovupoužiť.
- **Stanice:** 10-minútové dáta v `climate/now/data/`, k tomu súbory s metadátami staníc (názvy, súradnice, nadmorská výška) v `climate/now/metadata/`.
- **Háčik, ktorý určuje návrh:** ČHMÚ nemá jeden súbor so všetkými stanicami ako SHMÚ. Má **jeden súbor na stanicu a deň** a súbor rastie počas dňa (ráno 50 kB, večer ~180 kB). Pri ~200 staniciach je jedno kolo sťahovania rádovo desiatky MB. Preto je tvoje rozhodnutie o 30-minútovom intervale správne — pri 10 minútach by to bolo trojnásobne drahšie.

## Ako to bude fungovať

### Voľba krajiny

- V hlavičke pribudne prepínač **SK / CZ**. Voľba si pamätá, kde si naposledy bol, a dá sa nastaviť aj v profile ako domovská krajina.
- Adresy budú s predponou: `/cz/pocasie`, `/cz/radar`, `/cz/vietor`, `/cz/hlasenia`, `/cz/predpoved-okresy`, `/cz/blesky`. Slovenské adresy zostanú presne také, aké sú dnes — nič sa nepresúva a nič sa nerozbije.
- Web zostáva po slovensky. Pridám len české názvy okresov a staníc tam, kde patria.

### Aktuálne počasie a stanice

- Nová česká vrstva dát načíta metadáta staníc raz denne a merania každých 30 minút.
- Sťahovanie prebehne v dávkach s odstupom (ako to už robíme pri vetre na SK), aby nás ČHMÚ neodmietol.
- Získame teplotu, vietor, nárazy, vlhkosť, tlak, zrážky — teda to isté, čo máme pri SHMÚ.
- Mapa staníc, tabuľka staníc, detail stanice s 24-hodinovým grafom, denné rekordy — všetko rovnaké ako na SK.

### Radar

- Nový český zdroj popri slovenskom, s rovnakým vykresľovaním, farebnou škálou aj animáciou.
- Cache 30 minút. To znamená, že český radar bude ukazovať snímok starý až pol hodiny — pri radare je to citeľné, preto to spomínam otvorene. Ak by ti to prekážalo, radar sa dá vyňať z pravidla a nechať na 10 minút; poviem si to pred nasadením.

### Predpoveď po okresoch

- 76 českých okresov, tie isté modely a to isté rozhranie ako dnes na SK. Zdroj Open-Meteo, ktorý pokrýva ČR rovnako dobre.
- Potrebné sú súradnice stredov okresov a mapa okresov v rovnakom SVG štýle, aký máme pre SK.

### Blesky, hlásenia a automatické javy

- Výrez pre blesky sa rozšíri o české územie; mapa a počítanie sa budú filtrovať podľa zvolenej krajiny.
- Používateľské hlásenia budú mať krajinu a český okres; formulár ponúkne české okresy, keď je zvolené Česko.
- Automatické hlásenia (búrka, dážď, vietor, horúčava, mráz) pobežia aj pre ČR — s tým, že sa vyhodnocujú z dát, ktoré prídu raz za 30 minút, takže reagujú pomalšie ako na SK.

### Notifikácie a Facebook

- Obľúbené okresy a stanice v profile budú môcť byť aj české; notifikácie fungujú rovnako.
- Automatické príspevky na Facebook nechám zatiaľ **len pre Slovensko**. Ak ich budeš chcieť aj pre ČR, doplníme ich ako samostatný krok — je to najdrahšia operácia a má zmysel ju zapnúť až keď bude zvyšok overený.

## Vplyv na kredity a rýchlosť

- **Sťahovanie dát** je hlavná položka. Pri 30 minútach ide o 48 kôl denne namiesto 144 — to je zhruba tretina toho, čo by stálo desaťminútové obnovovanie. Voči dnešku sa celková záťaž zvýši približne o polovicu, nie na dvojnásobok.
- **Rýchlosť pre návštevníka sa nezmení.** Každá krajina má vlastné endpointy a vlastnú cache; kto pozerá slovenské stránky, o českých dátach vôbec nevie.
- **Cache na serveri** má dnes strop 200 kľúčov, čo by pri dvoch krajinách nestačilo — zdvihnem ho a rozdelím kľúče podľa krajiny.
- **Databáza** narastie: história českých staníc pribudne k slovenskej. Pri 30-minútovom ukladaní a ~200 staniciach je to zvládnuteľné, ale zavediem rovnaké čistenie starých záznamov, aké máme dnes.

## Postup prác

1. Základ: pojem krajiny v aplikácii, prepínač v hlavičke, české trasy, české okresy a ich mapa.
2. Predpoveď po okresoch pre ČR (najrýchlejšia viditeľná časť).
3. Stanice ČHMÚ: metadáta, merania, mapa teplôt, tabuľka, detail stanice, vietor.
4. Český radar a rozšírenie mapy bleskov.
5. Hlásenia, automatické javy a notifikácie pre ČR.
6. Denné rekordy, exporty obrázkov a doladenie textov.

## Technické detaily

- Zdroje: `opendata.chmi.cz/meteorology/climate/now/{data,metadata}/`, radar `meteorology/weather/radar/composite/maxz/hdf5/`.
- Nové moduly `src/lib/chmi-stations.ts`, `chmi-current.server.ts`, `chmi-radar.server.ts`; existujúce `shmu-radar.server.ts` a `precip.server.ts` sa parametrizujú podľa zdroja kompozitu namiesto kopírovania.
- Stĺpec `country` (`SK` / `CZ`, predvolene `SK`) do tabuliek `reports`, `station_history`, `station_daily_extremes`, `station_records`, `lightning_strikes`, `wind_gusts`, plus preferencia domovskej krajiny v `profiles`. Existujúce riadky sa doplnia na `SK`.
- Registre okresov a staníc presunúť do jednotného tvaru s kľúčom krajiny; `district-centers.ts` a `sk-regions.ts` dostanú české protipoly.
- Cron úlohy pre ČR na `*/30`; slovenské intervaly zostávajú nezmenené.
- Licencia ČHMÚ vyžaduje uvedenie zdroja — doplniť do pätičky a do exportovaných obrázkov.

## Otvorená otázka pred štartom

Radar: nechať ho pri 30 minútach ako všetko ostatné, alebo pre radar spraviť výnimku na 10 minút? Pri radare je polhodinové oneskorenie dosť viditeľné.
