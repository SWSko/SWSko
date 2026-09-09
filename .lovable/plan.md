# Čo ešte chýba Česku a Rakúsku oproti Slovensku

Prešiel som stránky, dátové moduly a automatiku. Nižšie je zoznam rozdielov, ktoré som naozaj našiel v kóde. Vyber si, ktoré body mám urobiť — nič nerobím bez tvojho odsúhlasenia.

## 1. Detail stanice a história (chýba v CZ aj AT)
Na Slovensku sa stanica dá rozkliknúť: 24-hodinový graf, denné extrémy, rekordy. České a rakúske stanice sa zobrazujú len ako zoznam a body na mape, bez detailu a bez tabuľky historických záznamov.

## 2. Rekordy dňa a denné extrémy (chýba)
Slovenská stránka teplôt má tabuľku denných záznamov, mapu denných extrémov (pre adminov) a „Rekordy dňa“. CZ/AT majú len aktuálne merania a rebríčky.

## 3. Sťahovanie obrázkov (chýba)
Pre Slovensko sa dajú stiahnuť brandované obrázky (teploty, teplotné okno, vietor, hlásenia, radar, verzia pre Instagram Stories). V CZ a AT sa nedá stiahnuť nič.

## 4. Automatický dážď a zrážkové hlásenia (chýba)
CZ/AT majú automaticky búrky, vietor, mráz a horúčavu. Automatické hlásenie dažďa podľa radaru beží zatiaľ len pre Slovensko. Rovnako chýba samostatná zrážková stránka — CZ aj AT majú len radar.

## 5. Hodinová predpoveď a „Tu a teraz“ (chýba)
Slovensko má hodinovú predpoveď, prehľad podľa GPS polohy a sekciu „Moje počasie“. Tieto časti sú viazané na slovenské okresy a stanice.

## 6. Vyhľadávanie a sitemap (chýba)
Vyhľadávanie na webe pozná len slovenské obce, okresy a stanice. Do sitemap sa české a rakúske stránky nepridávajú, takže ich vyhľadávače horšie nájdu.

## 7. Predpovede od autorov, aktuality a zdieľanie
Textové predpovede admina, počítadlá prečítaní a tlačidlá zdieľania sú len na slovenských stránkach.

## 8. Facebook (zámerne vypnuté)
Automatické príspevky sú podľa dohody len pre Slovensko. Dá sa zapnúť aj pre CZ/AT, ale je to najdrahšia časť.

## 9. Frekvencia dát
SK sa obnovuje každých 10 minút, CZ a AT každých 30 minút (radar 10 minút). To bola tvoja voľba kvôli nákladom — pripomínam len pre úplnosť.

## Odporúčané poradie
1. Detail stanice a história (najviditeľnejší rozdiel)
2. Rekordy dňa a denné extrémy
3. Sťahovanie obrázkov
4. Automatický dážď + zrážková stránka
5. Vyhľadávanie a sitemap
6. Hodinová predpoveď a „Tu a teraz“

## Technické poznámky
- `cz_station_history` / rakúsky ekvivalent už zbierajú merania, takže detail stanice je hlavne UI + country parameter v `station-history.server.ts`, `station-records.server.ts` a `day-records.functions.ts`.
- Exporty obrázkov si vyžiadajú country-aware obrys a okresné polygóny v `social-render.server.ts`, `temperature-image.ts`, `wind-image.ts`, `report-image.ts`.
- Automatický dážď potrebuje prepojiť `precip.server.ts` na `chmi-radar.server.ts` a `inca-radar.server.ts` namiesto pevného SHMÚ zdroja.
- `search.functions.ts` a `sitemap.xml.ts` potrebujú registre CZ/AT okresov a staníc.
