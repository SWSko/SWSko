# Optimalizácia načítavania dát (úspora nákladov, ~5000 používateľov)

Cieľ: znížiť počet automatických požiadaviek na server tak, aby appka pri 5000 používateľoch nespôsobovala zbytočné náklady a aby externé zdroje (SHMÚ) neblokovali našu IP.

## Čo sa zmení

### Hlásenia (/hlasenia)
- Automatické obnovovanie z 1 minúty na **5 minút**.
- Okamžité obnovenie po odoslaní nového hlásenia zostáva (už funguje).
- Pridá sa **tlačidlo „Obnoviť“** s časom posledného načítania, aby si používateľ mohol vyžiadať aktualizáciu kedykoľvek.
- Vypne sa obnovovanie pri každom prepnutí okna/karty a obnovovanie na pozadí, keď je karta neaktívna.

### SHMÚ dáta (teploty, stanice)
- Interval obnovy zjednotený na **10 minút** (SHMÚ publikuje 1-minútové dáta, pre nás stačí 10 min).
- Denné extrémy: **30 minút** (menia sa pomaly a ich výpočet je najdrahší).
- Vypnuté obnovovanie pri prepnutí okna a na pozadí.

### Flash news
- Z 1 minúty na **5 minút**.

### Serverová vyrovnávacia pamäť (kľúčové pri 5000 používateľoch)
Bez nej by 5000 ľudí znamenalo 5000 samostatných dopytov na SHMÚ. Pridám zdieľanú cache na serveri:
- aktuálne teploty staníc: platnosť 5 minút,
- denné extrémy: platnosť 15 minút,

takže bez ohľadu na počet používateľov pôjde na SHMÚ len niekoľko požiadaviek za hodinu. Odpovede dostanú aj hlavičku `Cache-Control`, aby ich vedela cachovať aj sieť pred aplikáciou.

## Čo sa nemení
- Radar a blesky — sú to hotové dlaždicové/streamové služby mimo nášho servera, náš server nezaťažujú.
- Automatické mazanie hlásení po 45 minútach beží v databáze, na náklady nemá vplyv.

## Technické detaily
- `src/routes/hlasenia.tsx`: `refetchInterval` 60_000 → 300_000, `refetchIntervalInBackground: false`, `refetchOnWindowFocus: false`, `staleTime` 300_000; nové tlačidlo obnovy volajúce `invalidateQueries` pre `["reports", ...]`.
- `src/components/TempExtremes.tsx`: aktuálne dáta 10 min, denné extrémy 30 min; vypnutý focus a background refetch.
- `src/components/StationTable.tsx`: rovnaké nastavenia (10 min).
- `src/components/FlashNews.tsx`: 5 min, bez focus refetch.
- `src/lib/observations.functions.ts`: cache v pamäti servera (`key → { data, expiresAt }`) okolo sťahovania SHMÚ súborov + `setResponseHeader('Cache-Control', 's-maxage=...')` v handleroch.