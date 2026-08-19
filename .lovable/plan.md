# Prechod SWS na mobilnú appku

## Základné rozhodnutie

Aktuálny web beží na TanStack Start + React + Supabase + Tailwind. Pre plnohodnotnú mobilnú appku s push, GPS na pozadí a vibráciami sú tri realistické cesty:

| Cesta | Časová náročnosť | Výhody | Nevýhody |
| --- | --- | --- | --- |
| **A. Expo / React Native** | 6–10 týždňov | Jeden kód pre iOS aj Android, push + GPS cez knižnice, ideálne na počasie | Treba prerobiť väčšinu UI komponentov a mapy |
| **B. Capacitor + existujúci web** | 3–5 týždňov | Najrýchlejšia, využije súčasný kód | Push a GPS na pozadí sú obmedzené, skôr "web v appke" |
| **C. PWA len na domovskú obrazovku** | 1–2 týždne | Žiadne poplatky, rýchle nasadenie | Bez push na iOS, bez GPS na pozadí, nie je v obchodoch |

Dopyt bol na **natívnu/React Native appku cez App Store + Google Play** → odporúčam cestu **A (Expo / React Native)**.

## Čo sa dá zachovať

- **Backend (Supabase + server functions):** zostáva takmer bez zmeny. Všetky `createServerFn`, tabuľky, RLS, cron poller a push logika ostávajú.
- **Autentifikácia:** Supabase Auth funguje aj v React Native cez `@supabase/supabase-js` + SecureStore.
- **Databázové schémy, dáta, obsah:** celé zostávajú, appka len číta/zapisuje iným klientom.
- **Logika a hooky:** čistá business logika (napr. výpočty vzdialenosti, extrémy, formátovanie) sa dá preniesť, ak ju oddelíš od React komponentov.

## Čo treba prerobiť

- **UI komponenty:** všetky Tailwind/Shadcn komponenty (`src/components/*`) treba napísať znovu cez React Native komponenty (`View`, `Text`, `ScrollView`, `TouchableOpacity`).
- **Mapy:** Leaflet sa v mobile nehodí. Použiť `react-native-maps` (Apple/Google Maps) alebo Mapbox.
- **Routing:** TanStack Router nahradiť `react-navigation`.
- **State a dáta:** `react-query` sa dá použiť aj v React Native, rovnako `zustand` / `tanstack-store`.
- **Obrázky a exporty:** serverové generátory obrázkov (`*.server.ts`) môžu ostať, appka ich len zobrazuje/sťahuje.
- **Web Push notifikácie:** nahradia sa Expo Notifications / Firebase Cloud Messaging / APNs.
- **Service worker:** v mobile sa nepoužije, nahradí sa background task / Expo location task.

## Natívne funkcie, ktoré potrebuješ

| Funkcia | Technológia | Poznámka |
| --- | --- | --- |
| Push notifikácie | Expo Notifications + FCM + APNs | Nutné vytvoriť certifikáty a projekt v Firebase/Apple Developer |
| GPS na pozadí | `expo-location` + background task | iOS aj Android obmedzujú background location, treba správne zdôvodniť v appke |
| Vibrácie | `expo-haptics` | Jednoduché pripojiť k prichádzajúcim búrkovým upozorneniam |
| Kaméra na hlásenia | `expo-image-picker` / `expo-camera` | Pre fotky hlásení |
| Splash screen / ikony | `expo-splash-screen`, adaptívne ikony | Treba nové grafické zdroje |

## Odhadovaná cena / čas

- **Vývoj:** 6–10 týždňov (1 senior React Native dev na plný úväzok)
- **Poplatky:**
  - Apple Developer Program: 99 USD/rok
  - Google Play: 25 USD jednorazovo
  - Expo: zdarma pre základné buildy, EAS Build/Submit prípadne platený podľa buildov
- **Backend:** zostáva bez výrazných nákladov, prípadne drobné úpravy na push tokeny

## Navrhované fázy

### Fáza 1 — Príprava a výber stacku (1 týždeň)
- Rozhodnúť Expo vs. React Native CLI (odporúčam Expo pre rýchlosť).
- Založiť projekt, nakonfigurovať EAS (Expo Application Services).
- Vytvoriť Firebase projekt pre Android push, Apple Developer certifikáty pre iOS push.
- Rozdeliť súčasný `src/lib/*` na pure-logiku a web/UI časť, ktorá sa prenesie.

### Fáza 2 — Základ appky (2 týždne)
- Autentifikácia (Supabase Auth + SecureStore).
- Navigácia (`react-navigation`), spodný tab bar (Domov, Mapy, Hlásenia, Profil).
- Seznam aktualít, predpovedí, profil, vyhľadávanie.
- Tmavý/svetlý režim.

### Fáza 3 — Mapy a poloha (2 týždne)
- React Native mapy, zobrazenie SHMÚ radarovej mozaiky, bleskov, hlásení, staníc.
- GPS lokácia a „Tu a teraz“ funkcia.
- Background location task (obmedzený, na upozornenia v okolí).
- Formulár na hlásenie.

### Fáza 4 — Push a notifikácie (1–2 týždne)
- Integrácia Expo Notifications.
- Backend rozšíriť o ukladanie Expo push tokenov (teraz sa ukladajú web PushSubscription tokeny).
- Mapovať pravidlá push na mobilné tokeny.
- Testovanie na reálnych zariadeniach.

### Fáza 5 — App Store / Google Play (1 týždeň)
- Build, podpísanie, screenshots, popisy, review.
- Vydanie ako interná/closed test, následne public release.

### Fáza 6 — Web zostáva živý ( paralelne)
- Súčasný web ostáva hlavným kanálom. Appka môže byť najprv „top funkcie“ verzia, neskôr doplniť admin nástroje.

## Hlavné riziká / úskalia

1. **Background GPS na iOS:** Apple prísne kontroluje, či na to máš dôvod. Pre počasie sa obhájiť dá, ale treba dobrý popis.
2. **Background push pri zabitej appke:** na iOS zabezpečený cez APNs; na Android cez FCM data messages.
3. **Mapy bez Google/Apple:** SHMÚ radar v appke najlepšie zobraziť cez vlastné dlaždice alebo overlay na `react-native-maps`.
4. **Veľkosť a výkon:** radarové dáta sú veľké, treba dávkovať a kešovať.
5. **Duplikovanie úsilia:** kým appka nebude mať všetky funkcie webu, treba udržiavať oba kanály.

## Doporučené minimum pre prvú verziu

- Domov: aktuality, predpovede, aktuálne teploty, tu a teraz.
- Mapy: radar, blesky, zrážky, hlásenia.
- Hlásenia: pridať hlásenie s GPS polohou, zobraziť v okolí.
- Profil: obľúbené okresy, nastavenie notifikácií.
- Push: upozornenia na búrku v okolí a nové predpovede.

## Čo potrebujem vedieť na začiatok

- Či preferuješ **Expo** (rýchlejší build, jednoduchšie push) alebo čistý **React Native CLI**.
- Či chceš, aby sa appka najprv zobrazovala **iba všeobecné funkcie**, alebo aj **admin rozhranie**.
- Či súhlasíš s tým, že web zostane hlavným kanálom a appka pobeží paralelne.
- Či máš / chceš založiť **Apple Developer účet** (99 USD/rok) a **Google Play Console** (25 USD).

## Odporúčanie

Začať fázou 1 s **Expo** — najrýchlejší spôsob, ako mať overenú push + GPS architektúru bez nutnosti veľkého investovať do natívneho vývoja. Ak by po testovaní vyšlo, že natívne funkcie sú príliš obmedzené, vieme sa vrátiť k vylepšenej PWA alebo Capacitoru.
