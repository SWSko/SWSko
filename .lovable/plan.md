# Zosúladenie mapy vetra s hláseniami

## Prečo to nastáva
Overené v kóde:
- Mapa vetra zobrazuje nárazy za **60 minút** (`WIND_WINDOW_MS` v `src/lib/wind-constants.ts`).
- Hlásenia sa zobrazujú len **45 minút** od vzniku (`listReports` / `listReportsByOkres` v `src/lib/reports.functions.ts`), potom sa mažú.
- Automatické hlásenie „Silný vietor“ vzniká **max. raz za 45 minút na okres** a viaže sa na časový „bucket“ (`autoKey` v `src/lib/wind.server.ts`). Ak vietor v okrese trvá dlhšie, hlásenie medzitým vyprší a nové sa vytvorí až v ďalšom bucketi.

Takže bod na mape vetra môže byť viditeľný 15–60 minút po tom, čo príslušné hlásenie už zmizlo.

## Návrh riešenia
1. Skrátiť okno mapy vetra na **45 minút**, aby zodpovedalo životnosti hlásení.
2. Zmeniť generovanie automatického hlásenia z pevného „bucketu“ na skutočný cooldown: nové hlásenie vznikne, keď v okrese nie je žiadne aktívne hlásenie o vetre (namiesto delenia času na bloky). Tým sa pri trvajúcom vetre hlásenie po vypršaní obnoví.
3. Doplniť do mapy vetra malý text pod mapou: „Nárazy za posledných 45 min — zodpovedá platnosti hlásení.“

## Technické detaily
- `src/lib/wind-constants.ts`: `WIND_WINDOW_MS = 45 * 60 * 1000`.
- `src/lib/wind.server.ts`: `auto_key` vytvoriť s unikátnym časovým razítkom a duplicitu blokovať výlučne kontrolou existujúceho hlásenia za posledných 45 min (kontrola už existuje) — odstráni sa závislosť na zarovnaných blokoch.
- `src/components/WindMap.tsx`: text nadpisu zoznamu a popisok zmeniť z „za poslednú hodinu“ na „za posledných 45 minút“.
