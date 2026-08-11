# Zrážky na "našej mape" okresov

Nová podstránka **/zrazky**, ktorá vyzerá a funguje ako mapa bleskov: podklad = naša mapa okresov Slovenska (nie cudzie dlaždice), a do nej sa vykresľujú plochy, kde práve prší — podľa dát z RainViewer.

## Čo pribudne

**Podstránka Zrážky (/zrazky)**
- Mapa okresov v rovnakom štýle ako Blesky a Hlásenia.
- Vyfarbené len tie oblasti, kde reálne prší (nie celý okres) — bunky zrážok podľa intenzity:
  slabý dážď (svetlomodrá) → dážď (modrá) → silný dážď (žltá/oranžová) → prívalový/krúpy (červená/fialová).
- Odhad smeru pohybu zrážkového poľa (šípka + text „postupuje na SV“), rovnako ako pri búrkových bunkách.
- Tooltip nad okresom: názov okresu, či tam prší a aká je najvyššia intenzita.
- Zoznam pod mapou: okresy so zrážkami, zoradené podľa intenzity.
- Automatická obnova každých ~5 minút (nový snímok RainViewer).
- Legenda intenzity.

**Export obrázka pre adminov**
- Tlačidlo „Stiahnuť obrázok“ (Facebook 1200x630 aj Instagram Story 1080x1920), v rovnakom vizuálnom štýle ako ostatné exporty (oblaky na pozadí, logo, kontaktné údaje, čas, prehľad okresov so zrážkami).

**Navigácia**
- Položka „Zrážky“ v menu Mapy (vedľa Radar, Blesky, Vietor, Hlásenia), plus pätička a sitemap.

## Ako to bude fungovať technicky

- `src/lib/precip-field.ts` — z RainViewer sa stiahne najnovšia radarová mozaika pre výrez Slovenska (rovnaký postup ako už používame v `radar-motion.ts`), farby dlaždíc sa premapujú na hodnoty intenzity (dBZ pásma) namiesto surového jasu.
- `src/lib/precip-cells.ts` — mriežkové zhlukovanie „mokrých“ pixelov do súvislých buniek, konvexný obal (hull) pre vykreslenie plochy, priradenie do okresov (bod-v-polygóne, rovnaká funkcia ako v `LightningMap.tsx`, vyčlení sa do `src/lib/geo-utils.ts` na zdieľanie).
- Smer pohybu: existujúca funkcia `radarMotionAt` + hook `useRadarMotion`.
- `src/components/PrecipMap.tsx` — react-leaflet mapa: GeoJSON okresov ako podklad + `Polygon` pre každú bunku, farba podľa intenzity, `Tooltip` s detailmi.
- `src/components/PrecipImageExport.tsx` + `src/lib/precip-image.ts` — export cez zdieľané `social-image.ts` helpery (pozadie, logo, päta s kontaktmi).
- `src/routes/zrazky.tsx` — `ssr: false`, lazy import mapy, vlastné `head()` meta (title, description, og, twitter).

Poznámka: RainViewer je verejné API s vlastnými dlaždicami — dáta SHMÚ sa nepoužívajú.

## Voliteľné rozšírenie (poviem, ak chceš)
- Automatické hlásenie „silný dážď“ pri prekročení prahu intenzity v okrese, obdobne ako pri búrkach z bleskov.
