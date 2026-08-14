# Kontrola: zobrazujú sa všetky stanice?

Porovnal som aktuálny súbor SHMÚ (1-minútové merania, 14. 8. 2026 19:30) s naším katalógom staníc.

## Zistenie

SHMÚ práve posiela dáta zo **94 staníc**, náš katalóg pozná **93** — ale nie sú to tie isté.

**6 staníc zo SHMÚ nemáme v katalógu, takže sa nezobrazujú nikde** (tabuľka, mapy, extrémy, exporty, denný súhrn):
`11872, 11876, 11881, 11890, 11892, 11893`

**5 staníc máme v katalógu, ale práve teraz neposielajú dáta** (11801 Kuchyňa, 11810 Bratislava – Mlynská Dolina, 11903, 11953, 11955). To je bežný výpadok stanice, nie chyba nášho kódu — objavia sa hneď, ako SHMÚ dáta pošle.

## Zámerné výnimky (ostávajú)

- Teplota mimo rozsahu −45 až +42 °C sa zahodí; na vysokohorských staniciach (Chopok, Lomnický štít, Skalnaté pleso, Kasprovv vrch, Štrbské pleso) aj hodnoty nad 30 °C.
- Sneh sa uzná len pri ≥ 1 cm a teplote do 3 °C.
- Nočné/denné teplotné okná: berú sa len stanice, ktoré merali celé okno (tolerancia 60 min).
- Rebríčky vetra zámerne ukazujú TOP 10 (mapa) a TOP 6 (obrázok).
- Na obrázkových exportoch sa niektoré popisky vynechajú, ak by sa prekrývali — bod na mape tam ale je; ide len o čitateľnosť.

## Čo navrhujem urobiť

1. Dohľadať názvy a súradnice 6 chýbajúcich staníc a doplniť ich do `src/lib/shmu-stations.ts`.
2. Overiť po doplnení, že sa objavia v tabuľke aj na mapách (počet staníc = počet staníc v feede).
3. Doplniť jednoduchú admin kontrolu: v monitoringu ukázať, koľko staníc SHMÚ posiela vs. koľko poznáme, aby budúce nové stanice nezostali nepovšimnuté.

Bod 3 je voliteľný — ak stačí len doplnenie staníc, spravím iba body 1–2.
