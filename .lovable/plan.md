# Rovnaké obrázky na Facebook, ako sťahuješ ručne

## Prečo teraz vyzerajú inak

Ručné sťahovanie („Stiahnuť obrázok“) kreslí grafiku priamo v tvojom prehliadači cez canvas —
fotka búrkových oblakov ako pozadie, sklenené panely, hlavička s logom a časom, mapa, čipy
s vysvetlivkami a pätička s kontaktmi. Server (automatické príspevky) prehliadač nemá, preto
tam vznikla zjednodušená grafika. Preto sa líšia.

## Čo spravím

Prenesiem tú istú grafiku 1:1 na server, aby automatické príspevky posielali presne to, čo
dostaneš pri ručnom sťahovaní:

- rovnaké pozadie (fotka oblakov + stmavenie + vinětácia),
- rovnaká hlavička: logo, „SEVERE WEATHER SLOVAKIA“, podnadpis, veľký čas a dátum vpravo,
- rovnaký nadpis a sklenený panel s mapou okresov,
- rovnaké čipy s vysvetlivkami (javy / stupnica radaru / blesky),
- rovnaká pätička (swsko.sk, info@swsko.sk, Facebook a Instagram),
- rozmer 1200 × 1200, rovnaké farby a typografia.

Týka sa to hodinových a polhodinových príspevkov: mapa hlásení, radar a (pri búrke) blesky.

## Ako to overím

Vygenerujem obrázky zo servera, porovnám ich vedľa ručne stiahnutých z webu a doladím
odchýlky (odsadenia, veľkosti písma, farby), kým nebudú zhodné. Až potom to pustím do
automatického uverejňovania.

## Technická časť

- Nový `src/lib/social-canvas.server.ts` — presná SVG kópia rozloženia z `report-image.ts`
  (`drawCloudScape`, `drawHeader`, `drawTitle`, `drawGlassPanel`, `drawChip`, `drawFooter`),
  vrátane fotky oblakov a loga vložených ako dáta.
- `src/lib/social-frame.server.ts` sa nahradí týmto rozložením; `hourly-facebook.server.ts`
  ho bude volať s rovnakými parametrami (nadpis, podnadpis, mapa, vysvetlivky).
- Mapa vnútri panela ostáva z `radar-image.server.ts` (radar / výplň okresov / blesky).
- Rasterizácia cez už existujúci `svg-render.server.ts` (resvg + Inter). Ak by WASM zlyhal,
  ostáva záloha: pošle sa aspoň samotná mapa, príspevok nespadne.
