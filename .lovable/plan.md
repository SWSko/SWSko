# Oprava automatického zverejňovania teplotných extrémov

## Zistenie
- Plánovač je aktívny a obe úlohy spúšťa každú hodinu o `:05`.
- Denné maximá sa majú publikovať o 22:05 a nočné minimá o 8:05 bratislavského času.
- Posledné oba plánované behy zlyhali pri generovaní PNG obrázka:
  - denné maximá: rasterizačné jadro WASM bolo inicializované opakovane,
  - nočné minimá: renderer sa použil skôr, než bolo jadro pripravené.
- Výpočet teplôt ani samotný plánovač nie sú príčinou. Chyba je v spoločnom serverovom prevode SVG na PNG.

## Úpravy
1. Upraviť spoločný PNG renderer tak, aby používal odporúčané asynchrónne API `Resvg.async()` a nepracoval s nepripraveným jadrom.
2. Odstrániť súbehový stav pri inicializácii WASM, ktorý spôsobuje chyby „already called“ a „not yet ready“.
3. Zachovať existujúce časy, výpočet okien, kontrolu duplicity aj Facebook integráciu bez ďalších zmien.
4. Overiť lokálne/serverovo vygenerovanie obrázka pre denný aj nočný režim bez jeho publikovania na Facebook.
5. Skontrolovať výsledok nasledujúceho automatického behu v záznamoch úloh; dnešný príspevok sa nebude posielať znovu.

## Technické detaily
- Dotknutý bude primárne spoločný modul rasterizácie `src/lib/svg-render.server.ts`.
- Automatické úlohy a ich endpointy zostanú nezmenené, pokiaľ test neodhalí ďalší problém.