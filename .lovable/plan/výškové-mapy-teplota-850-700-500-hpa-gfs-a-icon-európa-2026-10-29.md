# Výškové mapy – teplota 850 / 700 / 500 hPa (GFS a ICON, Európa)

## Čo pribudne
1. **Nová stránka „Výškové mapy"** v sekcii Mapy v menu (vedľa Mapy Európy).
2. **Mapa celej Európy** (rovnaký tmavý/satelitný podklad ako Mapa Európy) s farebnou plochou teploty a izotermami každé 2 °C (0 °C zvýraznená).
3. **Prepínače:**
   - Hladina: 850 hPa / 700 hPa / 500 hPa
   - Model: GFS / ICON
   - Čas: Teraz až +72 h (po 3 h), s posuvníkom a prehrávaním
4. **Legenda** teploty pre každú hladinu zvlášť (napr. 850 hPa −30 až +30 °C, 500 hPa −50 až −5 °C).
5. **Kliknutie na mapu** ukáže presnú teplotu v bode z oboch modelov.
6. **Stiahnutie obrázka** v tmavom dizajne (hladina, model, čas, legenda, podpis SWS) – voliteľné, ak chceš.

## Obmedzenia
- Dáta z Open-Meteo (GFS ~0,25°, ICON ~0,25° globálny / ICON-EU nad Európou). Mriežka cca 0,5–1°, takže mapa je prehľadová, nie detailná.
- Obnova podľa behov modelov (každých 6 h), dáta sa ukladajú do spoločnej cache, aby sa nezaťažoval zdroj.

## Technicky
- Verejný endpoint s cache (ako tlak na Mape Európy), postupné sťahovanie mriežky po dávkach; klient dostáva hotové izotermy (d3-contour) a farebnú mriežku.
- Nová routa `/vyskove-mapy`, odkaz v nav-config, head metadáta, sitemap.

Ktoré body schvaľuješ (najmä bod 6)?
