# Čo by som ešte doplnil / vylepšil

Nižšie je zoznam vecí, ktoré buď boli v pôvodnom kóde a ešte sme ich neurobili, alebo by moderná verzia mala mať navyše. Rozdelené podľa priority – vyberieš si, čo ideme robiť.

## 1. Používateľské účty a profily (chýbajúce kúsky z pôvodnej verzie)

- **Verejný profil pozorovateľa** – stránka `/profil/<meno>` so štatistikou (počet hlásení, posledné hlásenia, mapa jeho aktivít, dátum registrácie).
- **Rebríček TOP pozorovateľov** – kto poslal najviac hlásení za týždeň / mesiac / rok. V pôvodnom webe to bol silný motivačný prvok.
- **Avatar + krátke bio**, prípadne okres, z ktorého človek zvyčajne hlási.
- **Notifikácie / história** – zoznam mojich hlásení + možnosť ich vymazať.

## 2. Hlásenia – vylepšenia

- **Fotky k hláseniu** (bucket v backende už vieme používať) – 1–3 obrázky priamo z mobilu.
- **Intenzita javu** (slabá / silná / extrémna) a **presný čas javu** (nie iba čas nahlásenia).
- **Verifikácia adminom** – hlásenia od overených pozorovateľov by sa vizuálne líšili (odznak).
- **Archív hlásení** – po 45 min miznú z mapy, ale ostali by v archíve s filtrom podľa dátumu a javu (užitočné pre spätnú analýzu búrok).
- **Zdieľanie hlásenia** – OG image s mapou a údajmi pre Facebook / X.

## 3. Predpoveď a radar

- **Kombinovaný pohľad Radar + Blesky + Hlásenia** na jednej mape (prepínateľné vrstvy).
- **Predpoveď na 7 dní** pre vybrané mesto (cez Open-Meteo, zdarma, bez kľúča).
- **„Nowcast" upozornenie** – ak radar ukáže silné echo nad okresom, zobrazí sa upozornenie na hlavnej stránke.
- **Archív radaru** cez posuvník až 24 h dozadu (RainViewer to vie).

## 4. Aktuality (články) – vylepšenia

- **Kategórie / štítky** (búrky, sneženie, klimatológia, …) a filter podľa nich.
- **Súvisiace články** pod článkom.
- **Autor článku** viditeľne + link na jeho profil.
- **Zdieľanie na sociálne siete** a správne OG obrázky pre každý článok.
- **RSS feed** `/aktuality/rss.xml` – užitočné pre fanúšikov.

## 5. Encyklopédia

- **Vyhľadávanie** v encyklopédii + abecedný register.
- **Prepojenie z článkov** – ak sa v článku spomenie napr. „supercela", automaticky sa nalinkuje na encyklopedické heslo.
- **Obrázky / ilustrácie** k heslám.

## 6. Diskusia – vylepšenia

- **Kategórie fór** (Aktuálna situácia, Fotografie, Technika, Off-topic).
- **Notifikácia**, keď mi niekto odpovie na moje vlákno / príspevok.
- **Prílohy / obrázky** v príspevkoch.
- **Moderátorské nástroje** (skryť príspevok, zamknúť vlákno).

## 7. PWA a mobil

- **Inštalovateľná PWA** (manifest, ikony, offline shell) – ľudia si SWS pridajú na plochu.
- **Push notifikácie** pri nových hláseniach v ich okrese alebo pri silných búrkach.
- Ošetriť dotykové ovládanie mapy hlásení (aktuálne je zamknutá, čo je fajn, ale ovládanie FAB tlačidla už na mobile funguje).

## 8. SEO a metadata

- Každá route má vlastný `head()` s unikátnym titulkom, popisom, `og:image` (radar screenshot, cover článku, …).
- **Sitemap.xml** a **robots.txt** generované server routom.
- **JSON-LD** pre články (`NewsArticle`) a organizáciu.

## 9. Admin a prevádzka

- **Admin dashboard** s prehľadom: počet hlásení dnes, noví používatelia, čakajúce články.
- **Log akcií adminov** (kto čo zmazal / upravil).
- **Bulk import** starých hlásení z pôvodnej DB (ak by si to chcel neskôr).
- **Rate limiting** pre odosielanie hlásení a diskusných príspevkov (ochrana pred spamom).

## 10. Drobnosti / polish

- **Vyhľadávanie na celom webe** (Cmd+K – články, encyklopédia, diskusie).
- **Dark/Light theme prepínač** (základ je tmavý, ale niektorí ľudia chcú svetlý).
- **Skeleton loadery** namiesto prázdnych stránok počas načítavania.
- **404 stránka** s brandingom (aktuálne je generická).
- **Kontrola prístupnosti** (kontrast, aria-labely, klávesnica).

---

## Čo navrhujem urobiť ako prvé

Ak by som mal vybrať 3 balíčky s najväčším efektom pre komunitný weather web:

1. **Profily pozorovateľov + rebríček TOP** – motivácia hlásiť.
2. **Fotky k hláseniam + archív hlásení** – hodnota pre celú komunitu.
3. **PWA + push notifikácie na búrky** – ľudia otvárajú web hlavne keď „ide o niečo".

Napíš mi, ktoré body (alebo balíček) chceš, a spravím z toho konkrétny implementačný plán.
