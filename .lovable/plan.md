# Astronomické udalosti na Slovensku

Nová sekcia s prehľadom toho, čo sa dá na oblohe nad Slovenskom pozorovať — výpočty prebiehajú priamo v aplikácii, bez externých API a bez nákladov.

## Čo pribudne

### 1. Nová stránka `/obloha`

**Slnko a Mesiac**
- východ/západ Slnka, občiansky a astronomický súmrak, dĺžka dňa
- východ/západ Mesiaca, aktuálna fáza s percentom osvetlenia a grafickým znázornením
- najbližší nov, prvá štvrť, spln a posledná štvrť s dátumom a časom
- miesto: podľa domovského okresu z profilu, inak stred Slovenska, s možnosťou prepnúť na krajské mesto

**Meteorické roje**
- kalendár hlavných rojov (Kvadrantidy, Lyridy, Perzeidy, Drakonidy, Orionidy, Leonidy, Geminidy, Ursidy a ďalšie)
- dátum maxima, odhad počtu meteorov za hodinu, radiant
- podmienky pozorovania podľa fázy Mesiaca: „výborné / dobré / slabé“
- zvýraznenie roja, ktorý práve prebieha

**Zatmenia a konjunkcie**
- najbližšie zatmenia Slnka a Mesiaca s poznámkou o viditeľnosti zo Slovenska
- viditeľnosť planét (Merkúr, Venuša, Mars, Jupiter, Saturn) — ktorá je večer/ráno nad obzorom
- blízke zoskupenia planét a Mesiaca v najbližších týždňoch

### 2. Panel na úvodnej stránke
Kompaktný widget „Obloha dnes“ pod existujúcimi panelmi: východ/západ Slnka, fáza Mesiaca a najbližšie 2–3 udalosti, s odkazom na `/obloha`.

### 3. Navigácia
Odkaz „Obloha“ v hlavnom aj mobilnom menu a v pätičke, v rovnakom štýle ako ostatné položky.

## Technické detaily

- Pridám knižnicu `astronomy-engine` — čisté JS, presné efemeridy, funguje aj v serverovom runtime, bez API kľúčov.
- `src/lib/astro.ts`: výpočty (Slnko, Mesiac, fázy, planéty, zatmenia) + `src/lib/meteor-showers.ts` so statickým katalógom rojov posúvaným podľa roka.
- `src/components/HomeSkyToday.tsx` (widget) a `src/routes/obloha.tsx` (stránka) s vlastným `head()` — titulok, popis, og/twitter metadáta.
- Vizuál v existujúcom tmavomodrom glass štýle, sémantické tokeny, žiadne natvrdo zadané farby.
- Bez databázy a bez cron úloh — všetko sa počíta z dátumu a súradníc.

## Mimo rozsahu
Prelety ISS (vyžadovali by externé dáta) nerobíme.