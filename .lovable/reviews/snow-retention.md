# Platnosť snehových hlásení

Pravidlo: každá nahlásená výška snehu zostáva aktuálna 24 hodín od nahlásenia a následne sa odstráni z mapy a aktívnych hlásení.

| Miesto | Kontrola a výsledok |
| --- | --- |
| Formulár snehovej pokrývky a uloženie hlásenia | Prečítané: používa samostatný typ snehu a databázový čas vytvorenia, nie poslednú aktualizáciu. Bez zmeny. |
| Načítanie snehových hlásení | Prečítané: vlastná 24-hodinová hranica, nezávislá od 45-minútového zoznamu. Bez zmeny. |
| Mapa, body, plocha, počty, najnovšie hlásenia, TOP 5 a okresové súhrny | Prečítané: všetky čerpajú zo spoločného poľa bodov. Doplnená miestna expirácia pri najbližšom vypršaní; overené na živých hláseniach a posune času o 24 hodín. |
| Náhľad, Facebook a Story | Prečítané: používajú body zo snehovej stránky, preto nové obrázky dostávajú iba platné body. Už vytvorené obrázky ostávajú historickým snímkom bez prepisovania. |
| Bežné hlásenia, okresové počty a história | Prečítané: explicitne vylučujú sneh; nezmenené. |
| Tu a teraz, Moje počasie, automatické obrázky hlásení | Prečítané príslušné dotazy: explicitne vylučujú sneh; nezmenené. |
| Automatické mazanie aktívnych hlásení | Prečítaná skutočná úloha: chybne mazala všetky typy po 45 minútach. Opravená hranica iba pre sneh na 24 hodín; frekvencia ostáva každých 5 minút. Fyzické čistenie môže meškať najviac 5 minút, mapa si platnosť stráži samostatne. Overený uložený príkaz, šesť databázových hraničných prípadov a zachované reálne hlásenie staršie než 45 minút. |
| Databázové spúšťače | Prečítané živé definície: aktualizácia mení iba čas úpravy; vymazanie archivuje pôvodný záznam. Nespôsobujú predčasné mazanie. Existujúci archív a jeho záznamy nezmenené. |

Testy: 10 úspešných testov v troch súboroch; posledná kontrola aplikácie bez chýb. Nevytvárali sa ani neupravovali skúšobné hlásenia.