# Úlohy

## Obnovenie Facebooku
- [x] Overiť existujúci kľúč, plánované úlohy a prepínač: Facebook hlási vypršanie kľúča, úlohy sú aktívne, publikovanie vypnuté.
- [x] Dohľadať pôvodný postup cez aplikáciu SWS2 a aktuálnu dokumentáciu Meta.
- [ ] Obnoviť a otestovať kľúč stránky; čaká na získanie nového kľúča používateľom.
- [ ] Po overení kľúča obnoviť automatické publikovanie a overiť výsledok na zverejnenom webe.

## Dizajn obrázkov administrátorských modelov
- [x] Použiť spoločné oblačné pozadie, logo, hlavičku a pätičku mapových obrázkov pre ICON aj ALADIN vo všetkých formátoch; zachovať výrez, legendu a zvolený čas.
- [x] V prihlásenej administrácii overené oba modely a všetky tri PNG formáty, oblačné pozadie, logo, hlavička s platnosťou predpovede a pätička; mobil 390 px bez pretečenia, 9 testov prešlo, build OK.

## Náhľad administrátorských modelov pred stiahnutím
- [x] Najprv pripraviť náhľad vybranej oblasti a času, umožniť pôvodný výrez, Facebook a Story; sťahovať až potvrdením.
- [x] Overené v prihlásenej administrácii: oba modely, žiadne stiahnutie pri otvorení náhľadu, šesť PNG stiahnutí v správnych rozmeroch, telefón 390 px bez pretečenia; 9 testov, bez chýb prehliadača, build OK.

## Výrez sťahovaných modelov ICON a ALADIN
- [x] Exportovať vybrané Slovensko, Slovensko a okolie alebo Európu; zachovať správne súradnice pôvodného modelového obrázka a zvolený čas.
- [x] Overené všetkých šesť skutočných PNG stiahnutí v prihlásenej administrácii: Slovensko 1045 × 610, okolie 1811 × 1313, Európa 1274 × 1209; 6 testov prešlo, build OK.

## Textové predpovede – variant A
- [x] Časti dňa namiesto presných hodín, zrážky s prestávkou do 3 h ako jedna vlna, plynulejšie vety o oblačnosti, teplote a vetre; bez AI, bez zmeny zdrojov dát

## Pozastavenie slovenských dažďových upozornení
- [x] Vypnúť radarové aj staničné upozornenia na začiatok zrážok pred čítaním zdrojov a odosielaním, zachovať ostatné spracovanie.
- [x] Ponechať uloženú voľbu v profile, označiť „Dočasne nedostupné“ a zablokovať prepínač; 7 testov a prihlásený profil overené bez chýb, vietor a mráz dostupné, build OK. Na verejnom webe platí po publikovaní.

## Approved SEO fixes
- [x] Use the public domain in the robots sitemap directive and all sitemap entries; preserve crawler restrictions and page-specific lastmod timestamps.
- [x] Verify both served files: 181 public-domain URLs, valid XML, 39 page-specific lastmod entries; regression test passed, build OK. SEO corrections completed, awaiting scanner confirmation.

## Nové štatistiky
- [x] Admin: štatistika hlásení, prehľad upozornení, stav staníc (SK, CZ, AT, PL, HU)
- [x] Verejné: blesková bilancia s obrázkom na stiahnutie, odchýlky teploty a zrážok od normálu 1991–2020
- [x] 12 testov, všetkých päť stránok vyskúšaných na počítači aj mobile 375 px bez pretečenia; build OK
- [x] Výpadok ČHMÚ (zdroj nezverejňuje súbory od 7. 12. 15:22): označený modelový odhad na živých stránkach, mimo histórie, hlásení a obrázkov; overené na /cz/pocasie a /cz/vietor

## Prepínač zdroja snehovej mapy
- [x] Oddeliť SHMÚ a hlásenia ľudí pri bodoch aj ploche; 11 testov, živé prepínanie oboch zdrojov na mobile a počítači, bez pretečenia a chýb; build OK

## Platnosť snehových hlásení
- [x] Oddeliť sneh od 45-minútového čistenia a mazať až po 24 hodinách; opravená existujúca úloha bez zmeny frekvencie
- [x] 10 testov, 6 hraničných prípadov priamo v databáze, reálne hlásenie staršie ako 45 minút zachované; živá mapa s 12 zobrazenými hláseniami a automatické zmiznutie po posune času o 24 hodín; bez chýb, build OK

## Nezobrazené nové blesky
- [x] Porovnať živý zdroj s mapou a uloženými výbojmi; identifikovať ignorované korekcie súradníc
- [x] Použiť spoločné spracovanie opravených súradníc na všetkých mapách a v pravidelnom zbere
- [x] Overiť 4 testy, živé výboje na počítači aj mobile, uloženie a zachovanie po obnovení stránky; automatické hlásenie Horné Lefantovce (Nitra) overené v zozname hlásení; build OK
- Opravený pravidelný zber na zverejnenej stránke začne používať korekcie až po publikovaní.

## Obnova histórie zrážok SHMÚ
- [x] Doplniť presné desaťminútové úhrny z minútového archívu po hodinových častiach so spoločnou pamäťou
- [x] Pravidelne dopĺňať posledné dve hodiny v existujúcej úlohe histórie; neúplné merania nenahrádzať nulou a zachovať ostatné údaje
- [x] 15 testov plus 2 regresné testy SHMÚ; živý dvojhodinový úhrn na mape s 82 stanicami, Od–Do export s 53 stanicami pri skoršej kontrole, oba PNG formáty a mobil 375 × 651 bez pretečenia; build OK
- Prvý archívny pokus bol neúplný, opakovanie načítalo merania; skutočné medzery u SHMÚ naďalej vedú k vynechaniu stanice. Nasadený plánovaný beh s opravou histórie sa v tomto kroku nespúšťal; jeho zachovanie údajov a doplnenie po výpadku overuje test.

## Úhrny podľa dátumu a času
- [x] Výber Od–Do po 10 minútach v sťahovaní, najviac 48 hodín v dostupnej histórii
- [x] Výpočet bez dvojitého započítania hraníc a bez vydávania chýbajúcich meraní za nulu
- [x] Rovnaké obdobie v náhľade, Facebook aj Story; 11 testov, živé obdobie 22:00–22:30, oba downloady a mobil 382 × 639 bez pretečenia; build OK
- V histórii sú výpadky: pri kontrole malo úplné merania 32 staníc a 63 bolo vynechaných; dvojhodinové obdobie bez úplnej stanice je odmietnuté, nie prezentované ako nulový úhrn.

## Sedem úrovní pri sťahovaní úhrnov
- [x] Obnoviť sedem farieb podľa predlohy a sprístupniť všetkých šesť hraníc
- [x] Overiť 5 testov, náhľad zo živých úhrnov, Facebook aj Story a úpravu šiestej hranice na mobile; build OK

## Vlastná stupnica pri sťahovaní úhrnov
- [x] Doplniť úpravu štyroch hraníc v mm pred vytvorením náhľadu; zachovať farby a merania
- [x] Použiť rovnakú stupnicu pre legendu, stanice a oba formáty obrázka
- [x] Overiť 5 testov, skutočné staničné údaje, oba PNG formáty s hranicami 3/7/20/40 mm, odmietnutie neplatných hraníc, obnovenie stupnice a mobil 382 × 639; build OK

## Pokračovanie auditu — zjednotenie máp
- [x] Schváliť rozsah spoločného ovládania máp
- [x] Zjednotiť rámec Radaru, Vetra a Zrážok; zachovať mapy, zdroje, ovládanie aj exporty
- [x] Overiť desktop aj mobil 382 × 639 bez pretečenia; skutočné nárazy a staničné úhrny, časovú os zrážok, obdobie 2 h, stiahnutie vetra a oba formáty úhrnov; 3 testy prešli, build OK
- Radar používa aktuálne nastavený statický zdroj SHMÚ: jeho snímka bola overená; animácia alternatívneho zdroja ani denné/hodinové exporty vetra sa v tomto kroku nemenili a neboli osobitne skúšané.
- Ďalšie zásahy do komunity, jazykov, presnosti hraníc a prihlasovania nie sú súčasťou tohto kroku.

## Funkčnosť všetkých štyroch výškových modelov
- [x] Overiť pôvodný ICON a GFS, ICON-EU, HARMONIE vo všetkých troch hladinách: všetkých 12 volieb funguje
- [x] Opraviť vyraďovanie stále platnej predpovede po 24 hodinách, doplniť odstup pri limite zdroja a koordinovať načítanie hladín; 8 testov, všetky štyri PNG exporty a mobilné mapy overené
- [x] Označiť starší stiahnutý beh: ICON dočasne používa predpoveď stiahnutú 6. 11. pre hodinový limit Open-Meteo; načítanie najnovšieho behu počas limitu nie je overené

## HARMONIE vo výškových mapách
- [x] Overiť dostupné teploty 850/700/500 hPa a skutočné pokrytie vrátane Slovenska; maskovať body mimo regionálnej domény
- [x] Pridať samostatný model do výberu, porovnania a exportu bez zmeny farieb
- [x] Overiť 5 testov, živé načítanie všetkých troch hladín (1471 bodov, 20 dostupných termínov), PNG export a mapu na počítači aj telefóne bez vodorovného pretečenia

## ICON-EU vo výškových mapách
- [x] Pridať tretí samostatný model pre 850/700/500 hPa, časovú os, porovnanie v bode a export
- [x] Overiť živé načítanie ICON-EU: 25 časov do +72 h, 2760 bodov bez chýbajúcich hodnôt, 2 testy; všetky tri hladiny aj PNG exporty a zobrazenie na počítači/telefóne

## Kontrola dostupnosti teplôt SHMÚ
- [x] Porovnať živé súbory, čas meraní a zobrazené teploty
- [x] Opraviť zavádzajúce hlásenie, obnovu a odolnosť načítavania
- [x] Overiť testy a výsledné zobrazenie: 7 testov, 96 staníc, živé údaje načítané na náhľade aj verejnom webe

## Obrázok úhrnu zrážok za vlastné obdobie
- [x] Umožniť zvoliť celé obdobie 1–48 hodín a zobraziť úhrny za zvolený počet hodín
- [x] Pridať stiahnutie obrázka s vybraným obdobím a overiť výsledok na počítači aj telefóne

## Farebná stupnica obrázka úhrnov
- [x] Zjednotiť farby čísel vo Facebook a Story exporte podľa sedemstupňovej predlohy
- [x] Overiť hraničné hodnoty a oba formáty exportu; farby webovej mapy ponechať bez zmeny
- [x] Aktualizovať export podľa novej predlohy: 0–5 tmavozelená, 5–15 zelená, 15–30 tyrkysová, 30–50 modrá, 50–75 purpurová, 75–100 červená, >100 tmavočervená; overené 13 hraničných hodnôt a oba formáty

## Výpadok českých bleskov a búrok
- [x] Overiť príjem a mapu; opraviť ukladanie živých výbojov všetkých krajín, hranice súradníc, Prahu a blokovanie búrok dažďom
- [x] Test detekcie: päť výbojov v Brne vytvorí české búrkové hlásenie aj pri dažďovom hlásení; česká mapa bez chýb
- [ ] Overiť pri novej skutočnej českej búrke: zdroj počas kontroly neposkytol české výboje za posledných 15 minút

## Celoeurópska satelitná mapa
- [x] Návrh a schválenie satelitného podkladu, tlaku a frontov vrátane priblíženia a exportu
- [x] Satelitný podklad, radar, európske izobary po 5 hPa, stredy V/N, čas do +24 h a tmavý export
- [x] Overenie na počítači a telefóne: tlakové vrstvy, zmena času, priblíženie, export; bez chýb konzoly a vodorovného pretečenia
- [ ] Fronty: zapojiť až po overení spoľahlivého európskeho zdroja; zatiaľ sa zobrazuje informácia o nedostupnosti

- [x] 1c — kratšia retencia interných logov (job_runs 3 dni, cron história 1 deň, odpovede servera 6 h)
- [x] 2.6 — jednotné prázdne a chybové stavy (aktuality, encyklopédia, predpovede, diskusia, hľadanie, okresy)
- [x] 9 — „Moje počasie" doplnené o odkaz na celý prehľad okresu
- [x] 10 — pás „Rekordy dňa" na úvode
- [x] 11 — onboarding po registrácii (/vitaj)
- [x] 15 — upozornenie o neaktuálnych dátach aj v mapovej konzole
- [x] 20 — stránky „Počasie okres X" (/okres a /okres/nazov) + mapa stránok

## Česko (rozšírenie)
- [x] Základ krajín (SK/CZ), 76 českých okresov so stredmi
- [x] Predpoveď po českých okresoch /cz/predpoved-okresy (modely, hodinovka, nowcast)
- [x] České staničné dáta ČHMÚ: /cz/pocasie, 127 staníc, história v DB, poller */30
- [x] Český radar ČHMÚ: /cz/radar (mozaika maxz, mapa 76 českých okresov)
- [x] České mapy: /cz/blesky (živé výboje) a /cz/hlasenia (hlásenia + rýchle nahlásenie)
- [x] Notifikácie a automatické javy pre ČR (vietor, mráz, horúčava, búrky + push)

## Rakúsko (hotové)
- [x] 94 okresov, mapové podklady, predpoveď na 3 dni
- [x] Stanice GeoSphere TAWES (279 aktívnych), obnova 30 min + história
- [x] Zrážky INCA (1 km, krok 15 min), obnova 10 min
- [x] Mapa bleskov a hlásení, automatické hlásenia (vietor, mráz, horúčava)
- [x] Samostatná sekcia „Počasie AT" v menu, sitemap

## CZ/AT rozšírenie (hotové)
- Detail stanice s 24h grafom a dennými záznamami (/cz/pocasie, /at/pocasie)
- Stiahnutie brandovaných obrázkov (teploty, vietor, hlásenia) pre CZ a AT — pre adminov
- Mapa zrážok /cz/zrazky a /at/zrazky + automatické hlásenia dažďa každých 30 minút

## Admin
- [x] Aerologické merania (/admin/aerologia) — Skew-T, hodograf a indexy pre 8 staníc strednej Európy
- [x] Aerológia — správny smer a jednotky vetra, svetlý diagram, PNG export a porovnávacie vyhodnotenie

## Aktuálny návod
- [x] Texty podľa súčasných máp, piatich krajín, profilu a upozornení
- [x] Nové AI ilustrácie označené ako ilustračné, bez živých meraní
- [x] Overenie odkazov, obrázkov a zobrazenia na telefóne aj počítači

## Návratovosť (schválené body 1 a 3)
- [x] 1 — PushPrompt (2. návšteva / 20 s, mesačné odloženie) + testovacie upozornenie
- [x] 1 — profil: súhrn „Čo ti chodí" + tlačidlo testovacieho upozornenia
- [x] 3 — živý pás „Práve teraz" na úvode (blesky, nárazy, extrémy teplôt, zrážky, hmla; per krajina)

## Kontrola webu (28. 9.)
- [x] Blesky, hlásenia (45 min), obmedzenie opakovaných upozornení, chyby na stránkach

## Upozornenie „zrážky do 30 minút“ (8. 10.)
- [x] Stĺpec profiles.notif_rain_nowcast + prepínač v profile (SK/EN/DE)
- [x] nowcast-poll.server.ts + /api/public/hooks/nowcast-poll (Open-Meteo minutely_15, začiatok ≤45 min, cooldown 3 h, tiché hodiny, všetkých 5 krajín)
- [x] PushKind „nowcast“ v push-targeting
- [x] Cron poll-nowcast 7,22,37,52 * * * * (96×/deň)
- [x] Overené: manuálny beh ok (53 okresov, 0 chýb), tsgo čistý, build OK

## Tlakové útvary a fronty — SK a okolie (8. 10.)
- [x] Vrstvy Tlak a Fronty z modelu DWD ICON-EU
- [x] Izobary po 5 hPa, stredy V/N a automaticky odhadnuté fronty
- [x] Časová os Teraz až +24 h po 3 hodinách
- [x] Tlak a fronty v tmavom exporte mapy s časom platnosti a atribúciou
- [x] Admin: mapa modelových úhrnov zrážok 24/48 h (farby podľa predlohy SWS)

## Dohodnuté opravy auditu (bod 1)
- [x] Opraviť texty krajín a obnovu hlásení HU/PL
- [x] Sprístupniť /cz, /at, /hu, /pl s príslušnou krajinou
- [x] Rozlíšiť chybu načítania hlásení od prázdneho zoznamu
- [x] Uzavrieť plánovač pri chýbajúcom kľúči a nastaviť LF
- [x] Overiť testy a stránky na telefóne aj počítači

- Overené: 4 testy, živé mapy všetkých štyroch krajín, mobilné HU hlásenia a odmietnutie plánovača bez kľúča (401). Obnova HU/PL overená testom spoločnej cache; nové verejné hlásenie sa pri kontrole neodosielalo. Simuláciu výpadku zdroja sa nepodarilo overiť v prehliadači.

## Obrázok snehu aj pre údaje SHMÚ (26. 11.)
- [x] Sprístupniť sťahovanie obrázka pri oboch zdrojoch; merania SHMÚ previesť na body a doplniť ich okres zo skutočných hraníc
- [x] Rozlíšiť texty grafiky (33 meraní, TOP 5 staníc, Dáta: SHMÚ) a názov súboru sws-sneh-shmu
- [x] Overené: 19 testov, živé sťahovanie Facebook aj Story pri SHMÚ (33 meraní) aj pri hláseniach ľudí, build OK

## Predpovede z modelov – výber okresu, hodiny, riziká (12. 12.)
- [x] Hľadanie okresu s našepkávačom, tlačidlá „Podľa polohy“ a „Môj okres“
- [x] Hodinová predpoveď: výber dňa (24 h / zajtra / pozajtra), pás po hodinách s ikonami, úhrn v mm v grafe
- [x] Štítky rizikového počasia na karte dňa (mráz, vietor, výdatné zrážky, nový sneh, poľadovica, búrky, horúčava)
- Overené: testy pravidiel a hľadania, v prehliadači hľadanie, poloha, prepínanie dní, telefón bez pretekania. Štítky sa na živých dátach neukázali (pokojné počasie) – overené len testom.

## Vyhodnotenie predpovedí v administrácii (13. 12.)
- [x] Ukladanie predpovedí 8 modelov na zajtrajšok o 23:00 pre 20 staníc SHMÚ
- [x] Nočné doplnenie nameraných hodnôt (teplota, náraz vetra, 24 h úhrn zrážok)
- [x] Stránka /admin/vyhodnotenie-predpovedi: rebríček, víťaz po dňoch, podľa staníc
- [x] ALADIN 2,3 km v bodoch staníc (úprava spracovania; prejaví sa od ďalšieho behu)
- [ ] Po zverejnení a prvom celom dni skontrolovať prvý rebríček (čaká na zverejnenie a dáta)

## Dážď alebo sneh na stránke Zrážky a v upozorneniach (13. 12.)
- [x] Stránka Zrážky: okresy označené ako dážď, dážď so snehom alebo sneženie podľa teploty staníc
- [x] Texty upozornení na zrážky rozlišujú dážď, dážď so snehom a sneženie
- [ ] Znovu zapnúť upozornenia na zrážky (čaká na rozhodnutie používateľa)
- [ ] Mrznúci dážď a hranica sneženia z modelu (zatiaľ nerobené)

## Videá minulých meraní (schválený plán)
- [x] Bezpečné načítanie histórie a presných radarových snímok, bez dopĺňania medzier.
- [x] Spoločný náhľad a videoexport na Radare, Vetri, Tlaku a Teplote vzduchu, iba pre adminov.
- [x] MP4/WebM, značkový dizajn, výber obdobia a formátu, zrušenie prípravy.
- [x] 18 testov, serverové odmietnutie bez prihlásenia, skutočné MP4 všetkých štyroch máp na počítači aj mobilnom Chrome; Story 1080 × 1920 bez pretečenia, široký formát 1920 × 1080, 3h tlaková bilancia (19 snímok), smer vetra, zmena formátu, zrušenie a skutočný WebM overené. Nezávislá kontrola bez závažných nálezov.
- Safari a fyzický telefón neboli testované; radarové obdobie je obmedzené skutočne dostupnými súbormi SHMÚ, staničné pokrytie má medzery.
