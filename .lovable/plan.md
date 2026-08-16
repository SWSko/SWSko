# Čo ešte reálne chýba — overený zoznam

Predošlý zoznam bol zlý, ospravedlňujem sa. Prešiel som kód aj plánovač a väčšina vecí je naozaj hotová. Tu je stav a už len to, čo skutočne chýba.

## Už hotové (overené, netreba robiť)

- **Nočné blesky** — `poll-lightning` beží `* * * * *`, teda nepretržite 24/7 celý rok. Sezónne obmedzenie už neplatí.
- **Prehľad automatiky** — je v admine na stránke Štatistiky (behy úloh za 24 h, chyby).
- **Archív denných súhrnov** — `/suhrny` existuje, zoskupené po mesiacoch.
- **Tiché hodiny** — v profile: zapnutie, od–do a výnimka pre závažné javy.
- **Vyhľadávanie v hlavičke** — ikona lupy vedie na `/hladanie` v desktop aj mobilnom menu.
- **OG obrázky** — aktuality aj predpovede posielajú `og:image` a `twitter:image`.
- **Prázdne a chybové stavy** — `DataState` (EmptyState, DataError, SkeletonList) sa už používa.
- **Filtre hlásení** — filter podľa javu a okresu nad mapou je hotový.
- **Mazanie hlásení adminom** — funguje na stránke `/hlasenia`.
- **Prepínač máp** — `MapTabs` je na všetkých mapových stránkach.

## Čo naozaj chýba — návrhy

### A. Štruktúrované dáta (JSON-LD)
V žiadnej šablóne nie je `application/ld+json`. Google tak nevie, že aktuality sú články ani kto je vydavateľ. Doplniť `Article` pre aktuality a SWSkopédiu, `BreadcrumbList` pre navigáciu a `Organization` v koreni. Prínos: bohatšie výsledky vo vyhľadávaní.

### B. Stránky okresov (`/okres/<nazov>`)
Dnes neexistuje žiadna stránka pre konkrétny okres. Vytvoriť pre každý okres prehľad: aktuálna teplota z najbližšej stanice, aktívne hlásenia, dnešné extrémy, história. Prínos: dlhodobý zdroj návštevnosti z vyhľadávania („počasie Prešov“) a používatelia si môžu stránku uložiť.

### C. Porovnanie staníc
Dnes sa dá otvoriť len detail jednej stanice. Umožniť vybrať 2–3 stanice a vidieť ich 24 h grafy teploty v jednom grafe s farebným rozlíšením.

### D. Moderovanie hlásení priamo z mapy
Mazať sa dá len v zozname pod mapou. Pridať adminovi tlačidlo priamo do bublinky na mape a do bočného panelu, aby sa nesprávne hlásenie odstránilo jedným klikom tam, kde ho vidíš.

### E. Trend teploty pri staniciach
Ku každej stanici malá šípka a hodnota „za poslednú hodinu +1,8 °C“ (dáta v `station_history` už sú). Rýchlo ukáže, či sa otepľuje alebo ochladzuje — užitočné pri frontálnych prechodoch.

### F. Notifikácia „búrka sa blíži k tebe“
Dnes upozornenie príde, až keď je búrka v tvojom okrese. Z pohybu búrkových buniek (`storm-cells.ts` už existuje) sa dá odhadnúť smer a poslať upozornenie s predstihom 15–30 minút.

### G. Mesačné a ročné rekordy na webe
`station-records` sa prepočítavajú každú noc, ale verejne sú viditeľné len v detaile stanice. Pridať na `/pocasie` prehľad „rekordy mesiaca“ za celé Slovensko + zdieľateľný obrázok.

## Technická poznámka

- A, B sú hlavne routy a `head()` — najrýchlejšie na dodanie.
- C, D, E sú frontend nad existujúcimi serverovými funkciami.
- F a G potrebujú novú serverovú logiku a cron úpravu.

## Čo potrebujem od teba

Napíš písmená (A–G), ktoré chceš. Nemusíš brať všetko.