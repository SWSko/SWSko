# Prečo nevidíš zmeny v zvončeku

Zmeny sú nasadené a fungujú — v paneli sú pri oboch upozorneniach tlačidlá na odstránenie (overené priamo v tvojom náhľade). Problém je len viditeľnosť ikony koša:

- Ikona je nastavená tak, že na širších obrazovkách (nad 640 px) je **neviditeľná, kým na položku nenabehneš myšou**.
- Tvoje okno má 765 px, takže spadá do tejto kategórie — a na dotykovom zariadení sa „hover“ nedá vyvolať, takže ikona ostane skrytá.

## Čo upravím

- Kôš pri každom upozornení bude **vždy viditeľný** (jemne sivý), pri nabehnutí/dotyku sa zvýrazní červeno.
- Zvýšim dotykovú plochu tlačidla, aby sa dalo pohodlne trafiť na mobile.

## Technická časť

- `src/components/NotificationBell.tsx`: odstrániť `sm:opacity-0` / `group-hover:opacity-100` z tlačidla koša, ponechať farebný hover efekt.
