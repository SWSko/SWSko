# Ďalšie vylepšenia SWS — výber na schválenie

Tu je zoznam vecí, ktoré by web posunuli ďalej. Na konci si vyberieš, ktoré chceš, a ktoré nie. Ide len o návrh, nič sa zatiaľ nemení.

## 1. Oprava nočných bleskov (kritická chyba)

Dnes sa blesky zbierajú len 8:00–23:59 apríl–september. Nočné búrky (00:00–10:00) unikajú: chýbajú body na mape, nevznikajú automatické hlásenia a nepúchodzajú notifikácie. Navrhujem prejsť na nepretržitý zber s nízkou frekvenciou v zime.

## 2. Prehľad zdravia automatiky pre admina

Jednoduchá stránka v admine, kde vidíš:
- kedy naposledy zbehli jednotlivé cron úlohy (blesky, vietor, teploty, história, Facebook),
- či skončili úspešne alebo chybou,
- posledných pár chýb.

Nebudeš sa musieť pýtať, prečo niečo nevyšlo.

## 3. Archív denných súhrnov

Súhrny dňa sa teraz ukladajú, ale nemajú vlastný prehľad. Pridať stránku `/suhrny` (alebo vylepšiť existujúcu) s kalendárom, aby sa dalo rýchlo prekliknúť na minulé dni. Pomôže to návštevníkom aj vyhľadávačom.

## 4. Tiché hodiny pre push notifikácie

V profile si používateľ nastaví, v ktorých hodinách nechce dostávať upozornenia (napr. 22:00–07:00). Búrka v noci ho neprebudí, ak nechce. Nepôjde to adminom a kritickým výstrahám, len bežným automatickým hláseniam.

## 5. Vyhľadávanie priamo v hlavičke

Stránka `/hladanie` už existuje, ale pole chýba priamo v menu. Pridať rýchle vyhľadávanie s napovedaním pre aktuality, SWSkopédiu, predpovede a stanice. Na mobile sa rozbalí z ikony lupy.

## 6. Lepšie prázdne a chybové stavy

Jednotná hláška miesto prázdneho miesta — napr. „žiadne hlásenia v poslednej hodine“, „radar dočasne nedostupný“, „SHMÚ merania sa načítavajú“. Zároveň skeletony pri načítaní úvodnej stránky a tabuliek.

## 7. OG obrázky pre články a predpovede

Keď zdieľaš aktualitu alebo predpoveď na Facebooku, zobrazí sa náhľadový obrázok s nadpisom. Vytvorí sa automaticky z existujúcich obrázkov alebo generovaným kartičkám. Zvyšuje klikateľnosť.

## 8. Zjednotená stránka „Mapy“ s vrstvami

Radar, blesky, zrážky, vietor a hlásenia dnes majú samostatné podstránky. Vytvoriť jednu stránku `/mapy` s prepínačom vrstiev v hornej lište — menej klikania, jednotné ovládanie. Staré odkazy zostanú fungovať ako presmerovania.

## 9. Rekordy a zaujímavosti na stránke počasia

Automaticky generovaný pás: „najteplejšie miesto dnes“, „najchladnejšie miesto dnes“, „najsilnejší náraz vetra“, „najviac zrážok“. Viditeľné na `/pocasie` aj ako zdieľateľný obrázok.

## 10. Moderovanie hlásení priamo z mapy

Pre admina tlačidlá na skrytie/zmazanie nesprávneho hlásenia priamo v bublinke na mape. Dnes musíš ísť do databázy alebo čakať na expiráciu.

## Technická poznámka

- Body 1, 2, 4, 7, 9, 10 sú najmä serverové úpravy a cron.
- Body 5, 6, 8 sú frontend komponenty v existujúcom štýle.
- Každý bod sa dá robiť samostatne; nie sú závislé jeden od druhého.

## Čo potrebujem od teba

Napíš mi čísla, ktoré chceš spraviť, prípadne v akom poradí. Môžeš aj povedať „určite nie“ k niektorým bodom.