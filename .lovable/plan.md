# Predpoveď búrok na úvodnej obrazovke

Admin nahrá hotovú mapu predpovede búrok (tú istú, čo ide na Facebook), zadá platnosť a zapne zobrazenie. Na úvodnej stránke sa objaví blok v našom vizuáli: rám a hlavička v štýle webu, mapa ako nahratý obrázok a pod ňou naše textové vysvetlivky (pravdepodobnosť + intenzita). Obrázok sa needituje, len sa zasadí do nášho rámu, ktorý funguje v svetlej aj tmavej téme.

## Ako to bude vyzerať

Blok sa zobrazí hneď pod flash news, nad sekciou „Tu a teraz“.

```text
+----------------------------------------------------------+
|  PREDPOVEĎ BÚROK            platí 20.8. 10:00 - 21.8. 8:00|
+----------------------------------------------------------+
|                                                          |
|              [ nahratá mapa Slovenska ]                  |
|         (klik = zväčšenie na celú obrazovku)             |
|                                                          |
+----------------------------------------------------------+
| Pravdepodobnosť:  o Nízka   o Stredná   o Vysoká          |
| Intenzita:  o Nevýrazné  o Silné  o Intenzívne            |
|   Nevýrazné - prechodne silnejšie zrážky, krúpy do 2 cm   |
|   Silné - intenzívnejšie zrážky, krúpy 2-5 cm             |
|   Intenzívne - výdatné zrážky, nárazy vetra, krúpy 5+ cm  |
+----------------------------------------------------------+
| Toto nie je oficiálne varovanie. Oficiálne výstrahy SHMÚ. |
+----------------------------------------------------------+
```

Na mobile: mapa na celú šírku, vysvetlivky pod ňou v dvoch stĺpcoch farebných štítkov. Farby štítkov zodpovedajú mape (tyrkysová / modrá / fialová pre pravdepodobnosť; modro-fialová, oranžový okraj, červený okraj pre intenzitu).

## Admin

Nová položka v `/admin` → „Predpoveď búrok“:
- nahranie obrázka (rovnaký upload ako pri predpovediach),
- polia „Platí od“ a „Platí do“,
- voliteľná krátka poznámka (1-2 vety pod mapu),
- prepínač „Zobraziť na úvodnej stránke“,
- náhľad presne tak, ako to uvidí návštevník.

Blok sa automaticky skryje po uplynutí „Platí do“, aj keď ho admin nevypne.

## Technická časť

- Uloženie do existujúcej tabuľky `site_settings` pod kľúčom `storm_forecast` (JSON: `enabled`, `image_url`, `valid_from`, `valid_to`, `note`, `updated_at`). Žiadna nová tabuľka ani migrácia schémy; potrebná bude len RLS politika na zápis pre adminov, ak tam ešte nie je.
- Obrázok cez existujúci `ImageUpload` do bucketu `forecast-images`.
- `src/lib/storm-forecast.functions.ts` — server fn `getStormForecast` (verejné čítanie) a `saveStormForecast` (chránené, kontrola roly admin/moderátor).
- `src/components/StormForecastBanner.tsx` — vykreslenie na `src/routes/index.tsx`, dáta cez react-query s loaderom, aby sa zobrazil hneď pri načítaní.
- `src/routes/_authenticated/admin.burky.tsx` — admin formulár + náhľad.
- Vysvetlivky sú napevno v kóde (zodpovedajú legende na mape), aby boli čitateľné a dostupné aj pre čítačky obrazovky.
