# Sprísnenie zrážok podľa radaru SHMÚ

## Čo sa zmení

Mapa `/zrazky` aj automatické hlásenia budú vychádzať z toho istého zdroja — radarovej mozaiky SHMÚ (odrazivosť v dBZ). Dnes hlásenia už používajú SHMÚ, ale mapa berie farebné dlaždice RainViewer, preto sa občas rozchádzajú a mapa je citlivejšia na slabé echo.

Zároveň jemné (nie drastické) sprísnenie prahov, aby zmizli slabé prehánky a virga, ale skutočný dážď ostal.

## Prahy — jemné sprísnenie

| Prah | Teraz | Po zmene |
|---|---|---|
| dážď (dBZ) | 22 | 25 |
| silný dážď (dBZ) | 47 | 50 |
| min. počet buniek oblasti | 30 | 38 |
| min. plocha oblasti | 250 km² | 320 km² |
| min. plocha silného dažďa | 500 km² | 600 km² |
| min. buniek nad okresom | 6 | 8 |

Výnimka pre malé, ale intenzívne búrkové jadro zostáva — prudká lokálna búrka sa naďalej zobrazí aj nahlási.

## Kroky

1. Nový verejný endpoint `/api/public/radar/shmu/grid`, ktorý vráti klasifikovanú mriežku (0/1/2) nad výrezom Slovenska pre zvolený snímok. Prevzorkovanie a klasifikáciu prevezme existujúca funkcia zo serverovej detekcie, aby bol výpočet doslova ten istý.
2. `PrecipMap.tsx` bude čítať mriežku z tohto endpointu; ak SHMÚ zlyhá, spadne na doterajší RainViewer výpočet (rovnako ako to už robí server).
3. Upravené prahy v `precip-clusters.ts` a v SHMÚ klasifikácii v `precip.server.ts`.
4. Timeline (história snímkov) a admin panel doladenia zostávajú funkčné; posuvníky sa naviažu na rovnaké prahy.
5. Overenie: porovnám aktuálny snímok pred a po zmene — koľko oblastí prejde a ktoré okresy by dostali hlásenie.

## Technická poznámka

Súbory: `src/routes/api/public/radar/shmu/grid.ts` (nový), `src/lib/precip.server.ts` (export prevzorkovania, prahy `SHMU_DBZ_RAIN`/`SHMU_DBZ_HEAVY`, `MIN_OKRES_CELLS`), `src/lib/precip-clusters.ts` (`MIN_CELLS`, `MIN_AREA_KM2`, `MIN_AREA_STRONG_KM2`), `src/components/PrecipMap.tsx` (načítanie mriežky zo SHMÚ + fallback), `src/lib/precip-field.ts` (fallback ostáva bez zmeny). Bez nových závislostí a bez zmeny databázy.
