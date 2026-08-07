# Prepínač pre búrkové upozornenia v profile

Automatické búrky (a hlásenia) budú štandardne chodiť len z tvojho okresu a susedných okresov. V profile pribudne prepínač, ktorým si každý používateľ môže zapnúť búrkové upozornenia z celého Slovenska.

## Čo sa zmení

1. **Profil – Notifikácie**
   - Nový prepínač: „Búrky z celého Slovenska" (predvolene vypnutý).
   - Vypnutý = dostávaš búrky a hlásenia len zo svojho okresu a susedných okresov (ako doteraz).
   - Zapnutý = dostávaš búrkové upozornenia zo všetkých okresov.
   - Prepínač sa zobrazí pod existujúcim prepínačom „Búrky".

2. **Automatická búrka**
   - Vrátim späť poslednú zmenu, ktorá rozposielala automatickú búrku všetkým, kto má zapnuté flash upozornenia.
   - Push pôjde na: používateľov s domovským/obľúbeným okresom v zásahu (okres + susedia) **plus** všetkých, ktorí majú zapnutý nový celoslovenský prepínač.
   - Anonymné odbery (bez účtu) dostávajú búrky naďalej všetky, keďže o nich nevieme, kde bývajú.

3. **Zvonček** ostáva bez zmeny – v appke vidí každý všetky upozornenia.

## Technická časť

- **Migrácia**: `profiles.notif_storm_all boolean not null default false`.
- **`src/lib/push-targeting.server.ts`**: pri `kind = "storm"` obísť okresový filter, ak má profil `notif_storm_all = true`; `report` ostáva čisto okresový.
- **`src/lib/lightning.server.ts`**: odstrániť zjednotenie so `selectSubscribers(..., "flash")`, ponechať len `selectSubscribers(..., "storm", okres)`.
- **`src/routes/_authenticated/profil.tsx`**: nový prepínač + uloženie cez existujúcu `updateProfile` funkciu.
- **`src/lib/profiles.functions.ts`**: pridať pole do validátora a čiastočnej aktualizácie (bez premazania ostatných polí).
