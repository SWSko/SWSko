# Blesky: história z databázy (posledných 15 minút)

## Cieľ
Po refreshi stránky sa mapa bleskov okamžite naplní výbojmi za posledných 15 minút namiesto toho, aby začínala prázdna. Časové okno zostáva 15 minút.

## Ako to bude fungovať
- Prehliadače, ktoré majú otvorenú mapu, naďalej prijímajú výboje naživo a v krátkych dávkach (raz za ~15 sekúnd) ich odošlú na server, kde sa uložia.
- Pri otvorení/obnovení stránky sa najprv načíta uložená história za posledných 15 minút, potom sa dopĺňa naživo.
- Duplicity od viacerých súčasne pripojených návštevníkov sa zahodia (rovnaký výboj sa uloží len raz).
- Staršie záznamy ako 30 minút sa automaticky mažú, aby databáza nerástla.
- Detekcia búrky (5+ výbojov v okrese za 15 min) sa presunie na server a bude počítať z uložených dát — nebude ju už resetovať refresh a bude rovnaká pre všetkých.

## Dopad
- Mapa má zmysel aj pre návštevníka, ktorý práve prišiel.
- Auto-hlásenia sú spoľahlivejšie (nezávisia od jedného otvoreného okna).
- Zápisy do databázy: pri silnej búrke rádovo stovky riadkov za minútu, ale dáta sa priebežne mažú, takže tabuľka zostáva malá. Naďalej platí, že keď stránku nemá otvorenú nikto, dáta nepribúdajú.

## Technická časť
1. Migrácia: tabuľka `public.lightning_strikes` (`struck_at`, `lat`, `lon`, `okres`, unikátny kľúč na zaokrúhlené `struck_at`/`lat`/`lon` kvôli deduplikácii, index na `struck_at`). GRANT: `SELECT` pre `anon` a `authenticated`, `ALL` pre `service_role`; RLS zapnuté s verejným čítaním, zápis len cez server.
2. Server funkcie v `src/lib/lightning.functions.ts`:
   - `ingestStrikes` — prijme dávku výbojov, validuje cez Zod (bounding box Slovenska, čas max 15 min dozadu), obmedzí veľkosť dávky, zapíše cez `supabaseAdmin` s `upsert` + `ignoreDuplicates`.
   - `listRecentStrikes` — verejné čítanie posledných 15 minút cez publishable klienta.
   - Po zápise dávky sa spustí kontrola prahu búrky a vytvorenie hlásenia (presun logiky z `LightningMap.tsx`, znovupoužije existujúcu ochranu proti duplicitám v `reports.functions.ts`).
3. `src/hooks/useLightning.ts` — pridá počiatočné načítanie z `listRecentStrikes` a bufferovaný odosielací interval na `ingestStrikes`; zlúči serverové a živé výboje podľa kľúča.
4. `src/components/LightningMap.tsx` — odstráni sa klientská detekcia búrky (`reportStormDetection` volanie), počty okresov sa počítajú z už zlúčeného zoznamu.
5. Cron (cez insert tool, nie migrácia): mazanie záznamov starších ako 30 minút každých 10 minút.
