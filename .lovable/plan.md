# Aby sa ľudia radi vracali — čo doplniť a opraviť

## Kde sme dnes (skutočné čísla)

- 222 registrovaných účtov, ale dnes 36 návštevníkov
- 25 zapnutých push upozornení — teda len ~11 % účtov má dôvod vrátiť sa samo od seba
- Za posledných 30 dní: 7 hlásení, 0 správ v chate, 0 príspevkov v diskusii
- 17 uverejnených článkov

Obsah a dáta sú silné, chýba **dôvod vrátiť sa a pocit živej komunity**. Návrhy sú zoradené podľa toho, čo najviac pomôže.

## 1. Upozornenia ako hlavný návratový kanál (najväčší dopad)

- Po prvej návšteve nenápadná ponuka: „Chceš vedieť o búrke vo svojom okrese?" — jedno kliknutie, bez registrácie (push viazaný na zariadenie).
- V profile prehľadný súhrn „Dostávaš: búrky v okrese Piešťany, silný vietor" + testovacie upozornenie.
- Denné ranné zhrnutie (voliteľné): „Dnes ráno hmla na Záhorí, poobede búrky na strednom Slovensku."

## 2. Oživiť komunitu (chat a diskusia sú prázdne)

- Prázdny chat/diskusia pôsobia opustene — namiesto prázdna zobraziť posledné hlásenia a otázku dňa.
- Nahlásenie javu skrátiť na dva kroky priamo z úvodnej stránky (jav + poloha z GPS), foto voliteľne.
- Viditeľné poďakovanie: „Tvoje hlásenie videlo 240 ľudí", odznaky za prvé/10. hlásenie, rebríček prispievateľov mesiaca.
- Automatické hlásenia vizuálne odlíšiť od ľudských, nech je vidno, že za tým sú reálni ľudia.

## 3. Úvodná stránka ako „čo sa deje práve teraz"

- Hore jeden živý pás: najbližšia búrka/výboje, najsilnejší náraz vetra, najnižšia dohľadnosť, najteplejšie a najchladnejšie miesto — všetko preklikateľné.
- Pod tým „Dnes na Slovensku": 3–5 zaujímavostí generovaných z dát (rekordy dňa, prvý mráz, teplotný kontrast).
- Vlastný okres hore pre prihlásených, bez preklikávania.

## 4. Denný rituál

- Sekcia „Obloha dnes večer" a astro udalosti už máme — dať im pevné miesto na úvodnej stránke s dátumom najbližšej udalosti.
- Krátky „počasie v číslach za včera" blok — dôvod otvoriť web každé ráno.
- Detská sekcia: otázka dňa / kvíz dňa, nech sa deti (a učiteľky) vracajú.

## 5. Drobné opravy, ktoré kazia dojem

- Zjednotiť chybové hlášky („Údaje sa nepodarilo načítať") s tlačidlom Skúsiť znova namiesto holého textu.
- Prázdne stavy všade (žiadne hlásenia, žiadne blesky) nahradiť vysvetlením „teraz je pokojno" + odkaz inam.
- Zdieľanie: každý obrázok mapy má mať tlačidlo Zdieľať s pripraveným textom a odkazom späť na web.
- Rýchlosť prvého načítania úvodnej stránky — mapy načítať až keď sú na obrazovke.

## Čo navrhujem urobiť ako prvé

Bod 1 (ponuka upozornení + súhrn v profile) a bod 3 (živý pás „práve teraz" na úvodnej stránke). Sú to najmenšie zmeny s najväčším vplyvom na návraty.

## Technické poznámky

- Push: nový nenápadný `PushPrompt` (zobrazí sa po ~20 s alebo pri druhej návšteve, stav v localStorage), využíva existujúce `push_subscriptions` a `selectSubscribers`.
- Živý pás: nová komponenta `LiveStrip` nad `HomeMyWeather`, dáta z už existujúcich funkcií `listLiveGusts`, `useLightning`, `getSkObservations`, `day-records.functions` — bez nových tabuliek.
- Odznaky a rebríček prispievateľov: dopočítať z `reports` (author_id, created_at), žiadna nová schéma; zobraziť v profile a pod mapou hlásení.
- Prázdne stavy a chyby: spoločná komponenta `EmptyState` + `ErrorRetry`, i18n SK/EN/DE.
