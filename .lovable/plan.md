# Oprava automatického hlásenia pre Bardejov

## Overený stav

- Databáza eviduje **6 výbojov v okrese Bardejov za 15 minút**, takže hranica 5 bola splnená.
- Poller beží úspešne a zapisuje výboje; problém teda nie je v načítaní bleskov.
- Pre Bardejov nevzniklo žiadne automatické hlásenie ani flash news.
- Poistka proti duplicitám je čiastočný unikátny index. Zápis cez `upsert` ho nevie použiť ako konfliktový cieľ a kód túto databázovú chybu momentálne potichu preskočí.

## Oprava

1. Nahradiť čiastočný unikátny index na `reports.auto_key` bežným unikátnym indexom. Databáza aj naďalej dovolí viac manuálnych hlásení s prázdnym kľúčom, ale zablokuje dve rovnaké automatické hlásenia.
2. Zachovať pravidlo: najviac jedno automatické hlásenie pre okres za 30 minút a flash news vytvoriť iba pri skutočne novom hlásení.
3. Prestať ignorovať chybu pri automatickom zápise. Poller má pri zlyhaní vrátiť jasnú chybu, aby sa podobný problém dal odhaliť priamo z histórie behov.
4. Po oprave spustiť detekciu nad aktuálnym 15-minútovým oknom a overiť, že Bardejov vytvorí presne jedno hlásenie a jednu flash news.
5. Overiť opakovaným behom, že ďalší poll nevytvorí duplikát.

## Rozsah

- Bez vizuálnych zmien.
- Bez zmeny hranice 5 výbojov, 15-minútového okna či 30-minútovej ochrany proti duplicite.
- Oprava databázovej poistky a chybového hlásenia pollera.