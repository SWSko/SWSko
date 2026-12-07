# Náhľadové obrázky pre zdieľanie (og:image)

Obrázky 1200×630 v `public/og/` sa kreslia v prehliadači z `og.html`.

1. `node scripts/og-images/server.cjs`
2. Otvor `http://localhost:5199/og.html` – zobrazí všetky obrázky.
3. Uloženie: `?save=1` (do `scripts/og-images/out/`) alebo `?save=1&target=public` (priamo do `public/og/`).
   Len vybrané: `&only=radar,deti-burka`.

Nový obrázok: doplň záznam do `CONFIGS` v `og.html` a cestu do `src/lib/og-image.ts`.
Po zmene obrázkov zvýš `VERSION` v `src/lib/og-image.ts`, aby siete načítali nové.
