# Export hlásení ako obrázok pre Facebook

Admin/moderátor dostane na stránke Hlásenia tlačidlo „Stiahnuť obrázok“, ktoré vygeneruje hotový PNG so sumárom aktuálnych hlásení — pripravený na nahranie na FB.

## Ako bude obrázok vyzerať

Formát 1200 × 1200 px (štvorec, ideálny pre FB príspevok), tmavomodré pozadie v štýle webu.

```text
+------------------------------------------------------+
|  [LOGO]  SEVERE WEATHER SLOVAKIA        7. 8. 2026    |
|          Prehlad hlaseni                    11:50     |
+------------------------------------------------------+
|                                                      |
|            MAPA SLOVENSKA (okresy)                   |
|      okresy s hlasenim vyfarbene podla javu,         |
|      tenke biele hranice, znacky s emoji             |
|                                                      |
+------------------------------------------------------+
|  PREVLADAJUCI JAV:  Burka  (12 z 18 hlaseni)          |
+------------------------------------------------------+
|  18 hlaseni za poslednych 45 minut                   |
|  Burka 12   Blesk 4   Krupobitie 2                   |
|                                                      |
|  Okresy: Pezinok (4), Bardejov (3), Malacky (2), ... |
+------------------------------------------------------+
|  swsko.sk · info@swsko.sk · Severe Weather Slovakia  |
+------------------------------------------------------+
```

Obsah: logo a názov, dátum a čas generovania, mapa okresov s farebným vyznačením javov, prevládajúci jav, celkový počet hlásení, rozpis podľa typu javu, zoznam okresov s počtami a pätička s kontaktom.

## Technické riešenie

- Nový modul `src/lib/report-image.ts`: vykreslí celý obrázok do `<canvas>` (1200×1200, 2× DPI) a vráti PNG blob.
  - Mapa sa kreslí priamo z `public/data/sk-districts.geojson` jednoduchou projekciou (bounding box → canvas), takže netreba screenshot Leafletu ani novú závislosť.
  - Farby okresov a značky používajú existujúce `JAV_STYLE` / `styleForJav`, aby obrázok sedel s mapou na webe.
  - Logo sa načíta z `src/assets/logo.png.asset.json` cez `Image` + `drawImage`.
- Nový komponent `src/components/ReportsImageExport.tsx`: tlačidlo „Stiahnuť obrázok“ + náhľad v dialógu s možnosťou stiahnutia.
- V `src/routes/hlasenia.tsx` sa tlačidlo zobrazí len keď `useIsStaff().isStaff`, vedľa existujúcich admin akcií. Použije už načítané `reports` z react-query — žiadne nové serverové volania ani DB zmeny.

## Čo sa nemení

Žiadne zmeny v databáze, RLS ani serverových funkciách; export beží celý v prehliadači.