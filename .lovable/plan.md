# Denné teplotné extrémy bez výpadkov

## Čo som overil

Denné maximum a minimum sa **nepočítajú z toho, čo si práve pozrel v prehliadači**. Počítajú sa z archívu SHMÚ za celý deň, takže hodnota z 15:03 sa dá zachytiť aj vtedy, keď sa stránka obnoví až o 15:10. Na obrazovke sa zobrazenie len oneskorí (cache 15 minút), údaj sa nestratí.

Problém je inde. Overil som dnešný archív SHMÚ:

- SHMÚ zverejňuje nový súbor **každých 5 minút** (dnes 400 súborov).
- Jeden súbor obsahuje len **cca 14 minút** meraní (napr. súbor z 16:35 obsahuje 15:20–15:33).
- Náš výpočet berie **iba každý 5. súbor**, teda krok 25 minút.

25-minútový krok pri 14-minútovom obsahu znamená, že **približne 11 minút z každých 25 nikto neprečíta**. Špička o 15:03 teda reálne môže vypadnúť — nie kvôli obnovovaniu stránky, ale kvôli preskakovaniu súborov.

## Čo navrhujem

1. **Zmenšiť krok vzorkovania na každý 2. súbor** (10 minút) — menej ako 14-minútové pokrytie jedného súboru, takže deň je pokrytý bez dier.
2. **Prírastkový výpočet.** Namiesto prehľadávania celého dňa pri každom prepočte si server zapamätá doterajšie maximum a minimum plus posledný spracovaný súbor a spracuje len nové súbory od posledného behu. Prvý beh v daný deň prejde deň celý, ďalšie behy len 2–3 súbory.
3. **Extrémy sa nikdy neznižujú.** Priebežné maximum/minimum sa drží v pamäti servera, takže aj keby SHMÚ dočasne nevrátil dáta, už zaznamenaný rekord dňa zostane.
4. Cache extrémov skrátim z 15 na 10 minút — vďaka prírastkovému výpočtu je to aj tak lacnejšie ako dnes.

## Vplyv na náklady

Dnes: každý prepočet stiahne ~58 súborov. Po zmene: prvý beh dňa ~144 súborov, potom ~2 súbory každých 10 minút — dohromady výrazne menej sťahovania než teraz, a to pri hustejšom pokrytí. Pre používateľov sa nič nemení, dáta idú stále cez zdieľanú serverovú cache.

## Technické detaily

- `src/lib/observations.functions.ts`: `computeDailyExtremes` prepísať na prírastkový režim — filter `i % 5` nahradiť `i % 2`, pridať stav `{ folder, lastFile, max, min }` držaný v module, pri zmene dňa stav resetovať.
- `getSkDailyExtremes`: TTL cache 10 minút, `Cache-Control: s-maxage=600`.
- Bez zmien v UI (`TempExtremes.tsx`) a bez zmien v databáze.