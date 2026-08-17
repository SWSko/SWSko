# Anonymné hlásenia: obmedzenie zneužitia

## Čo sa stalo

Tie dve hlásenia (21:06 Banská Bystrica „Iné“ a 21:07 Kremnica „Búrka“) **neposlal náš automat**. Overené v databáze: majú príznak „automatické = nie“, prázdny účet aj meno autora. Náš automat vždy podpisuje „SWS“ a píše text v tvare „Radar zaznamenal zrážky — okres …“.

Šlo teda o ručne odoslané anonymné hlásenia cez formulár na stránke. Text vyzerá ako skopírovaná výstraha odinakiaľ, s prilepeným zvyškom „…ACTIVEstanica vo Vranove nad Topľou“.

Dnes je odoslanie anonymného hlásenia možné bez prihlásenia, bez akéhokoľvek limitu, dĺžka textu až 2000 znakov a hlásenie sa okamžite zobrazí na mape aj rozošle ako notifikácia ľuďom v okrese a susedných okresoch.

## Čo navrhujem

Anonymné hlásenia nechám povolené (sú pre komunitu užitočné), ale doplním brzdy:

1. **Limit počtu** — z jednej IP adresy maximálne 2 anonymné hlásenia za 15 minút. Prihlásených používateľov limit netrápi (5 / 15 min).
2. **Kratší text pre anonymov** — max. 300 znakov (prihlásení naďalej 2000). Zabráni to prilepovaniu dlhých skopírovaných výstrah.
3. **Bez notifikácií z anonymných hlásení** — push upozornenia sa rozpošlú len pri hláseniach od prihlásených používateľov a z automatiky. Anonymné hlásenie sa zobrazí na mape, ale nikoho nezobudí.
4. **Rýchle mazanie pre adminov** — v bočnom paneli mapy hlásení pribudne pri každom hlásení tlačidlo „Zmazať“, viditeľné len pre admina/moderátora.
5. **Zmazanie tých dvoch hlásení** hneď teraz.

## Technické detaily

- Nová tabuľka `report_rate_limit` (hash IP, čas), zapisuje a kontroluje sa v `createReport` v `src/lib/reports.functions.ts`; staré záznamy sa čistia denne.
- Validácia dĺžky textu podľa toho, či požiadavka nesie platný prihlasovací token.
- Blok s notifikáciami v `createReport` sa spustí len keď `author_id` nie je prázdne.
- `ReportsMap.tsx`: tlačidlo mazania volá existujúcu funkciu `deleteReport` (chránená rolou), zoznam sa po zmazaní obnoví.
