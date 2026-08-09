# Oprava: logo prekrýva menu na počítači

Na širokej obrazovke sa názov „Severe Weather Slovakia“ vedľa loga zalomí do troch riadkov a preteká cez prvé položky menu („Domov“, „Aktuálne teploty“).

Príčina: hlavička je jeden riadok s logom vľavo a navigáciou vpravo, ale ani jedna časť nemá určené, ktorá sa má pri nedostatku miesta zmenšiť. Text názvu sa preto zalomí a vyleze mimo svojho priestoru namiesto toho, aby sa skrátil.

## Čo opravím

- Blok s logom a názvom dostane pevné správanie: nezalamuje sa, pri užšom okne sa názov skráti (alebo sa pri stredných šírkach zobrazí len logo), takže nikdy neprekryje menu.
- Navigácia dostane vlastný priestor a nebude sa prekrývať s logom; položky menu sa nezalomia.
- Menšie zjednotenie odsadenia, aby hlavička vyzerala vyvážene na 1280 px aj na širokouhlom monitore.

Bez zmien vo funkciách, iba vzhľad hlavičky.

## Technické detaily

- `src/routes/__root.tsx`, `SiteHeader`: na odkaz s logom pridať `min-w-0 shrink-0` a na názov `whitespace-nowrap` + zobrazenie od `lg` (na `md` ostane len logo).
- Na `<nav>` pridať `min-w-0 flex-1 justify-end flex-nowrap`; položky `whitespace-nowrap`.
- Overím v prehliadači na šírkach 1280, 1440 a 1920 px.
