# Výkonnostné vylepšenia — vyber si

Prebral som kód aj databázu a pripravil zoznam zmien, ktoré by najviac zrýchlili načítanie stránky, znížili počet dotazov na backend a zlepšili zážitok na mobile. Každý bod je samostatný, takže si môžeš vybrať len tie, ktoré chceš.

Napíš písmená (A–F), ktoré mám spraviť. Nemusíš brať všetko.

## A. Centrálne nastavenia cache pre React Query

Dnes má `QueryClient` v `src/router.tsx` predvolenú hodnotu `staleTime: 0`, takže každý dotaz považuje za okamžite zastaralý. Mnohé komponenty si to rátajú ručne (`staleTime: 5 * 60_000`, `staleTime: 10 * 60_000`), iné nie a refetchujú zbytočne.

**Čo sa zmení:**
- V `src/router.tsx` sa nastavia centrálne hodnoty: `staleTime: 2 * 60_000` a `gcTime: 10 * 60_000`.
- Pre loadera na úvodnej stránke zostane `staleTime: 5 * 60_000` pre aktuálne teploty a flash news.
- Zníži sa počet opakovaných requestov pri prepínaní stránok a obnove okna.

**Vplyv:** stredný — menej serverových volaní, rýchlejšie prechody medzi stránkami.

## B. Odolný serverový cache namiesto neobmedzeného in-memory Map

Aktuálny `src/lib/server-cache.ts` je obyčajný `Map`, ktorý:
- nevyhadzuje staré záznamy proaktívne (rastie do nekonečna),
- neprežije cold-start serverless inštancie,
- nezabezpečuje zdielanie medzi viacerými inštanciami.

**Čo sa zmení:**
- Pridá sa TTL (time-to-live) + maximálny počet kľúčov + LRU evikcia.
- Pridá sa strop na veľkosť hodnoty, aby sa necacheovali obrovské dáta (napr. pol roka histórie staníc).
- Zachová sa existujúce API, takže sa nebudú musieť meniť volajúce funkcie.

**Vplyv:** stredný až vysoký — stabilnejšia pamäť na serveri, rýchlejšie opakované volania, menšia záťaž Supabase.

## C. Lazy-loading pre časti úvodnej stránky, ktoré sú "pod čiarou"

Úvodná stránka (`src/routes/index.tsx`) okamžite načítava všetky sekcie: `HomeTemperatureMap`, `HomeReportsMap`, `HomeFavoriteStations`, `HomeSkyToday`. Väčšina z nich je pod prvou obrazovkou a zdržiava prvotné renderovanie.

**Čo sa zmení:**
- Sekcie pod čiarou (`HomeReportsMap`, `HomeFavoriteStations`, `HomeSkyToday`) sa prevedú na `React.lazy` s `Suspense` skeletonmi.
- Hlavný obsah (flash news, Moje počasie, teplotná mapa) sa vykreslí hneď.
- Zníži sa počet dátových volaní v prvom načítaní, kým používateľ ešte nescrolloval.

**Vplyv:** vysoký — rýchlejšie prvé načítanie, lepší LCP na mobile.

## D. Optimalizácia databázových indexov na horúcich cestách

V databáze chýbajú indexy na často čítaných stĺpcoch. Kontrola z `src/lib/` ukazuje, že tieto dotazy bežia na plných tabuľkách:
- `station_history` — dotazy podľa `station_id` a `measured_at` (história, rekordy, extrémy).
- `lightning_strikes` — dotazy podľa `struck_at` (posledných 15 minút).
- `wind_gusts` — dotazy podľa `measured_at` a `okres`.
- `reports` — dotazy podľa `created_at`, `okres` a `is_auto` (aktuálne hlásenia).
- `station_daily_extremes` — dotazy podľa `day` a `station_id`.

**Čo sa zmení:**
- Pridá sa nová migrácia s indexmi na uvedené stĺpce/kombinácie.
- Indexy sa navrhnú tak, aby pokryli konkrétne WHERE/ORDER BY v existujúcich dotazoch.

**Vplyv:** vysoký — najmä pre históriu staníc a blesky, kde tabuľky rastú najrýchlejšie.

## E. Lepšie code-splitting pre ťažké mapové stránky

Mapové stránky (`/zrazky`, `/blesky`, `/vietor`, `/hlasenia`, `/pocasie`) ťahajú Leaflet a veľké komponenty. Dnes sú zrejme súčasťou hlavného balíčka, takže sa načítavajú aj vtedy, keď používateľ ide na úvodnú stránku.

**Čo sa zmení:**
- Overí sa a doplní sa dynamický import mapových komponentov v rámci trasy, aby sa načítali až pri prvom otvorení danej mapy.
- Leaflet až po hydration, keď je to potrebné.

**Vplyv:** stredný — menší hlavný JS bundle, rýchlejšia úvodná stránka.

## F. Optimalizácia ukladaných obrázkov (predpovede, exporty)

Nahraté obrázky predpovedí a exportné mapy pravdepodobne nie sú komprimované alebo prevedené do moderného formátu (WebP/AVIF). Pre väčšie obrázky to môže znamenať zbytočné stovky kB na mobile.

**Čo sa zmení:**
- Pri ukladaní do bucketu `forecast-images` sa automaticky vyrobí aj WebP variant (ak to Lovable Cloud storage podporuje) alebo sa aspoň zníži kvalita JPEG na 85 %.
- Pre exporty sa použije kompresia PNG (napr. `pngquant` nemôže bežať na edge, takže sa využije canvas `toBlob` s nižšou kvalitou pre JPEG exporty a WebP tam, kde podporuje prehliadač).

**Vplyv:** stredný — rýchlejšie načítanie stránok s predpoveďami, menej dát na mobile.

## Technické poznámky

- Body A, B a C sú čisto frontend/kódové zmeny bez rizika pre dáta.
- Bod D vyžaduje novú databázovú migráciu — indexy sa dajú pridať bez výpadku (vytvorenie indexu neblokuje čítanie, iba krátko zápis).
- Bod E si vyžaduje kontrolu existujúcich `lazyRetry` importov, aby sme nezlomili SSR pre verejné trasy.
- Bod F závisí od toho, či sa ti páči komprimácia — dá sa obmedziť len na nové nahraté obrázky.

## Otázka pred realizáciou

Napíš písmená (A–F), ktoré chceš. Odporúčam začať kombináciou **A + C + D**, pretože to prinesie najviditeľnejšie zrýchlenie pri najmenšej zmene kódu. Ak chceš, môžem spraviť aj všetky naraz.
