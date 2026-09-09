# Vertikálny rez odrazivosťou (výškový profil zrážok)

Nová admin sekcia, ktorá ukáže, v akej výške je aká odrazivosť — teda ako vysoko siaha zrážkový alebo búrkový oblak a kde je jeho najsilnejšie jadro.

## Čo pribudne

**Nová stránka `/admin/vertikalny-rez`** (len pre adminov, dlaždica v administrácii ako pri aerológii), s dvomi kartami:

### 1. Vertikálny rez (české radary Brdy a Skalky)
- Malá mapa, na ktorej si používateľ klikne dva body — začiatok a koniec čiary rezu.
- Pod mapou sa vykreslí zvislý rez: vodorovne vzdialenosť pozdĺž čiary, zvisle výška 0–16 km, farby rovnaká dBZ stupnica ako na radare.
- Prehľadávanie posledných snímok (5-minútový krok) + tlačidlo „Posledné dostupné“.
- Popisky: maximálna odrazivosť rezu, výška jadra, výška vrcholu ozveny.
- Pokrytie: Česko a časť západného/stredného Slovenska v dosahu radaru Skalky (~250 km). Mimo dosahu sa zobrazí upozornenie.

### 2. Výškové mapy pre Slovensko
- Prepínač dvoch produktov SHMÚ: **Echo top** (výška vrcholu zrážkovej ozveny v km) a **CAPPI 2 km** (odrazivosť v hladine 2 km nad morom).
- Zobrazenie ako existujúci radar — mapa Slovenska s prekryvom a časovou osou posledných snímok.
- Vlastná farebná stupnica pre echo top (km), rovnaká dBZ stupnica pre CAPPI.

### Sťahovanie obrázka
Obe karty dostanú tlačidlo na stiahnutie v rovnakej brandovanej grafike ako ostatné mapy (Facebook aj Instagram Stories).

## Technické detaily

Zdroje dát (verejné, overené):
- `opendata.chmi.cz/.../radar/sites/{brd,ska}/vol_z/hdf5/` — ODIM PVOL objemové merania, 5-minútový krok, všetky elevácie.
- `opendata.shmu.sk/.../skcomp/etop/` a `.../cappi2km/` — ODIM kompozity, rovnaký formát ako existujúci `zmax`.

Nové súbory:
- `src/lib/radar-volume.server.ts` — parser ODIM PVOL (jsfive): načíta elevácie, `elangle`, `rscale`, `nbins`, `nrays`, gain/offset; vzorkovanie lúčov do bodov (lat, lon, výška) so 4/3-Earth refrakčným modelom.
- `src/lib/cross-section.server.ts` — pre zadanú čiaru vypočíta mriežku vzdialenosť × výška, pre každú bunku vyberie najbližšie meranie (obidva radary, silnejší signál vyhráva), vráti PNG rez + štatistiky.
- `src/lib/shmu-products.server.ts` — načítanie `etop` a `cappi2km` cez existujúcu logiku z `shmu-radar.server.ts` (rozšírenie o parameter produktu namiesto pevného `zmax`).
- Endpointy `src/routes/api/public/radar/xsection/{frames,image}.ts` a `src/routes/api/public/radar/shmu-product/{frames,image}.ts` — binárna cache, ETag, pri výpadku HTTP 200 s prázdnym výsledkom (nie 502).
- Komponenty `CrossSectionPanel.tsx`, `ShmuProductMap.tsx`, `src/routes/_authenticated/admin.vertikalny-rez.tsx`.
- Export cez existujúce `SocialDownloadButtons` a spoločné brandovanie z `report-image.ts`.

Výkon: objemový súbor je väčší než kompozit, preto sa dekódovaný objem drží v `binary-cache.server.ts` (posledné 2–3 snímky), rez sa počíta z cache. Sekcia je admin-only, takže zaťaženie je nízke; nespúšťajú sa žiadne nové cron úlohy.
