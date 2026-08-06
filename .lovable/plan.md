# Prečo prestali chodiť automatické hlásenia a flash news

## Čo sa deje

Serverová úloha, ktorá každú minútu sťahuje blesky (`poll-lightning`), **zlyháva pri každom spustení**. V histórii plánovača je pri každom behu tá istá chyba:

```text
ERROR: schema "net" does not exist
```

Rozšírenie `pg_net`, cez ktoré plánovač volá serverovú trasu `/api/public/hooks/lightning-poll`, v databáze aktuálne nie je nainštalované. Preto:

- server nič nesťahuje na pozadí,
- v databáze je za posledných 15 minút len 6 výbojov (z toho 3 s určeným okresom) — a to len tie, ktoré nahral prehliadač, keď bola stránka `/blesky` otvorená,
- prah pre automatickú búrku je 5 výbojov v jednom okrese za 15 minút, takže sa nikdy nedosiahne,
- tabuľka automatických hlásení je preto prázdna a nevzniká ani flash news.

Na stránke `/blesky` blesky vidíš preto, že tam idú naživo z websocketu priamo do prehliadača — to je iná cesta ako tá, z ktorej sa vyhodnocujú hlásenia.

## Riešenie

1. Znova povoliť rozšírenie `pg_net` v databáze.
2. Preplánovať úlohu `poll-lightning` (rovnaké okno: každú minútu, 8–21 UTC = 10:00–24:00 nášho času, apríl–september), aby sa načítala s funkčným `net.http_post`.
3. Overiť v histórii behov plánovača, že úloha končí úspechom a že pribúdajú záznamy v tabuľke výbojov s vyplneným okresom.
4. Overiť, že po nazbieraní 5+ výbojov v jednom okrese vznikne automatické hlásenie aj flash news.

## Poznámka

Serverové sťahovanie beží proti publikovanej verzii webu. Ak sa v kroku 3 ukáže, že úloha už síce beží, ale trasa vracia chybu, doladím to podľa odpovede zo servera.
