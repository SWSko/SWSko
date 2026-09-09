# Rozšírenie webu o Rakúsko, Česko a Poľsko

## Krátka odpoveď

Áno, ale nie rovnomerne. Predpovede po okresoch vieme spraviť pre všetky tri krajiny prakticky hneď a v rovnakej kvalite ako dnes (používame Open-Meteo, ktoré pokrýva celú Európu). Aktuálne merania staníc vieme spraviť pre všetky tri, len z troch rôznych zdrojov s rôznymi údajmi. Radar vieme spraviť plnohodnotne pre Česko, čiastočne pre Rakúsko a v Poľsku je to najslabšie.

## Čo som naživo overil (dnes ráno)

- **Česko — ČHMÚ opendata:** funguje bez registrácie. Radarový kompozit v tom istom formáte a s tou istou logikou názvov ako SHMÚ (`T_PABV23_C_OKPR_...hdf`), takže náš existujúci radarový kód sa dá znovupoužiť takmer bez zmeny. Aj 10-minútové dáta staníc sú verejné.
- **Poľsko — IMGW:** verejné API vracia merania synoptických staníc (teplota, vietor, vlhkosť, zrážky, tlak) — ale len raz za hodinu a bez nárazov vetra. Radar je dostupný v obmedzenej podobe, treba ho ešte preveriť.
- **Rakúsko — GeoSphere Austria:** moderné otvorené API, stanice TAWES každých 10 minút vrátane nárazov vetra. Radarový obraz cez toto API priamo nie je; existuje mriežka zrážok (INCA), tú treba samostatne preveriť.

## Čo by sa dalo pre ktorú krajinu

| Funkcia | Česko | Rakúsko | Poľsko |
|---|---|---|---|
| Predpoveď po okresoch (3 dni, modely) | plne | plne | plne |
| Hodinová predpoveď, „Tu a teraz“ | plne | plne | plne |
| Aktuálne teploty staníc na mape | plne (10 min) | plne (10 min) | slabšie (1 hodina) |
| Nárazy vetra + automatické hlásenia vetra | plne | plne | nie (chýba údaj) |
| Radar zrážok | plne, ako máme dnes | čiastočne (iná technológia) | neisté |
| Blesky | plne (rozšírenie výrezu) | plne | plne |
| Hlásenia používateľov, mráz, horúčava | plne | plne | plne |
| Denné rekordy, história staníc | plne | plne | obmedzene |

## Čo to znamená prakticky (rozsah práce)

Nie je to „prepnúť vypínač“. Dnes je celý web postavený na Slovensku: zoznam okresov, mapa okresov, zoznam staníc, slovenské skloňovanie, výrez pre blesky a radar, texty na Facebook. Rozšírenie znamená:

1. **Zaviesť pojem krajiny** naprieč webom — voľba krajiny v hlavičke a v profile, adresy typu `/cz/predpoved-okresy`, oddelené mapy a zoznamy.
2. **Mapové podklady** pre okresy: ČR 76 okresov, Rakúsko 94, Poľsko 380 powiatov. To sú nové mapy a nové ťažiská obcí — najväčší kus „tichej“ práce, hlavne Poľsko.
3. **Nové zdroje dát** — pre každú krajinu vlastné čítanie staníc, prevod jednotiek a názvov, vlastná cache a vlastné automatické úlohy.
4. **Jazyk.** Web je po slovensky. Buď to necháme po slovensky (najlacnejšie, dáva zmysel pre Čechov a Slovákov v pohraničí), alebo pridáme preklady — to je samostatný veľký balík.
5. **Náklady a záťaž.** Počet staníc a úloh na pozadí sa zhruba zštvornásobí. Treba predĺžiť cache a spúšťať sťahovanie pre danú krajinu len vtedy, keď ju niekto naozaj používa.

## Odporúčaný postup po etapách

- **Etapa 1 (rýchla, malé riziko):** predpoveď po okresoch + hodinová predpoveď pre ČR, AT, PL. Bez nových zdrojov, len okresné mapy a ťažiská.
- **Etapa 2:** aktuálne merania staníc pre Česko a Rakúsko (mapa teplôt, vietor, detail stanice, denné rekordy).
- **Etapa 3:** český radar (najbližšie k tomu, čo už máme) a rozšírenie mapy bleskov na celý región.
- **Etapa 4:** Poľsko v obmedzenom režime (hodinové stanice, bez nárazov), radar podľa výsledku preverenia.
- **Etapa 5:** hlásenia používateľov, automatické javy a Facebook texty pre nové krajiny.

## Technické detaily

- Zdroje: ČHMÚ `opendata.chmi.cz` (ODIM_H5 radar `composite/maxz`, `climate/now/data` 10-min stanice), GeoSphere `dataset.api.hub.geosphere.at/v1/station/current/tawes-v1-10min`, IMGW `danepubliczne.imgw.pl/api/data/synop`.
- Existujúci `shmu-radar.server.ts` / `precip.server.ts` sa dá parametrizovať na iný kompozit; georeferencovanie číta z atribútov súboru, takže ČR by mala prejsť bez nového kódu na dekódovanie.
- Zaviesť `country` do tabuliek `reports`, `station_history`, `station_daily_extremes`, `lightning_strikes`, `wind_gusts` a do profilových preferencií; existujúce riadky doplniť na `SK`.
- Zoznamy staníc a okresov presunúť z jednotlivých `*-stations.ts` do jednotného registra podľa krajiny.
- Licencie: ČHMÚ a GeoSphere vyžadujú uvedenie zdroja — doplniť do pätičky a do exportovaných obrázkov.

## Čo potrebujem od teba

Ktorú krajinu chceš ako prvú a či ide o plnú funkcionalitu, alebo najprv len predpovede. Podľa toho pripravím podrobný plán prvej etapy.
