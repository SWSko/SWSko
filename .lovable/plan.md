# Radar strednej Európy z otvorených dát meteoslužieb

Nová stránka `/radar-europa` s radarovou mozaikou strednej Európy, animáciou posledných snímok, bleskami a sťahovaním obrázka. Bez RainViewera — mozaiku poskladáme z otvorených dát jednotlivých národných meteorologických služieb.

## Zdroje dát

Už máme napojené a overené:

- **SHMÚ** (Slovensko) — radarová mozaika, krok 5 minút
- **ČHMÚ** (Česko) — radarový kompozit, krok 5 minút, presahuje aj nad Nemecko, Poľsko a Rakúsko
- **GeoSphere Austria INCA** (Rakúsko) — zrážkové pole, krok 10 minút

Doplníme:

- **DWD** (Nemecko) — otvorený radarový kompozit z `opendata.dwd.de`, krok 5 minút; pokrýva Nemecko a presahuje do Poľska, Česka a Rakúska
- **ARSO** (Slovinsko) — verejný radarový kompozit
- **IMGW** (Poľsko) a **HungaroMet** (Maďarsko) — doplníme len ak sa pri overení potvrdí stabilný verejný prístup; Poľsko aj Maďarsko sú tu najslabšie pokryté a ich územie čiastočne dopĺňa nemecký a český radar

Prvým krokom implementácie je overenie dostupnosti a licencie DWD, ARSO, IMGW a HungaroMet. Zdroj, ktorý sa neukáže ako spoľahlivo verejný, do mozaiky nezaradíme a v pätke obrázka uvedieme len tie, ktoré sa reálne použili.

## Ako sa zdroje spoja

Každý radar má vlastný geografický rozsah a vlastný čas snímky. Server ich zloží do jednej spoločnej mozaiky:

- Snímky sa zarovnajú na najbližší 5-minútový čas, aby animácia bežala synchronizovane.
- V miestach prekryvu má prednosť domáci radar (nad SK ide SHMÚ, nad CZ ČHMÚ, nad AT INCA, nad DE DWD), zvyšok dopĺňa najbližší susedný.
- Výsledok je jeden hotový obrázok na snímku, ktorý sa v prehliadači len prekladá cez mapu — telefón teda nesťahuje päť radarov naraz.
- Hotové mozaiky sa krátko cacheujú na serveri (rovnaký mechanizmus ako pri českom a rakúskom radare), takže záťaž na zdrojové servery aj kredity zostávajú nízke.

Ak niektorý zdroj dočasne vypadne, mozaika sa poskladá z ostatných a v rohu mapy sa zobrazí poznámka, ktorá oblasť chýba.

## Blesky

Živé výboje zo siete Blitzortung, ktorá je celoeurópska — na tejto stránke rozšírime výrez na celú strednú Európu, takže uvidíme aj búrky v Poľsku, Maďarsku či Nemecku. Vrstva sa dá vypnúť.

## Čo bude na stránke

- Veľká mapa strednej Európy s poskladanou radarovou mozaikou
- Prehrávanie animácie (play/pauza, krok vpred/vzad, časová os s časom snímky)
- Prepínače vrstiev: Zrážky, Blesky
- Tlačidlo „Stiahnuť obrázok" — brandovaný export v rovnakej grafike ako ostatné mapy, vrátane verzie pre Instagram Stories; do obrázka sa dostanú len zapnuté vrstvy
- Farebná dBZ stupnica a pätka so zoznamom použitých meteoslužieb

## Zaradenie v menu

Položka „Radar Európa" pribudne vedľa „Počasie SK a okolie", aby sa nemiešala s národnými sekciami.

## Technické detaily

- Nové servery zdrojov v štýle `chmi-radar.server.ts`: `dwd-radar.server.ts`, prípadne `arso-radar.server.ts`, `imgw-radar.server.ts`, `hungaromet-radar.server.ts`, každý s vlastným parserom, retry a bounds modulom (klientsky bezpečné `*-radar-bounds.ts`).
- Skladanie: `src/lib/euro-radar.server.ts` — spoločný zoznam časov (`/api/public/radar/euro/frames`) a rasterizácia do jedného PNG v Web Mercatore (`/api/public/radar/euro/image?f=`), s `server-cache`, ETagom a `stale-while-revalidate`, po vzore INCA/ČHMÚ endpointov. Pri výpadku zdroja vracať HTTP 200 s prázdnym/čiastočným výsledkom, nie 502.
- Frontend: `src/routes/radar-europa.tsx` + `src/components/EuroRadarMap.tsx` (Leaflet, `ImageOverlay` na spoločné bounds, predsťahovanie snímok kvôli plynulej animácii). Výrez cca 44–56 °N, 5–27 °E s obmedzeným oddialením, výška ako pri mape „SK a okolie".
- Blesky cez existujúci hook `useLightning` s parametrizovaným bounding boxom; SK stránky zostanú nezmenené.
- Export cez nový `src/lib/euro-radar-image.ts` v štýle `region-image.ts` (helpery z `report-image`, `drawDbzScale`, hranice štátov jemnou bielou) + `SocialDownloadButtons`.
- Žiadne nové tabuľky ani cron úlohy; sťahovanie prebieha na požiadanie s cache.
- Vlastný `head()` s názvom, popisom a OG tagmi.
