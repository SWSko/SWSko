# Sezónne a denné obmedzenie načítavania bleskov

Cieľ: znížiť prevádzkovú spotrebu kreditov tým, že serverové sťahovanie bleskov bude bežať iba vtedy, keď majú búrky reálny zmysel — počas búrkovej sezóny a v aktívnej časti dňa.

## Čo sa zmení

Dnes beží úloha `poll-lightning` každú minútu (a v rámci nej dva behy s 30-sekundovým odstupom), teda 24 hodín denne, 365 dní v roku. Po zmene pobeží len v okne:

- **Mesiace:** apríl až september
- **Hodiny:** 10:00 – 24:00 (miestneho času)

Mimo tohto okna sa nič nesťahuje a backend má šancu uspať sa.

To je zhruba 6 mesiacov × 14 hodín denne = **približne 29 % pôvodného času**, čiže rovnaký pokles prevádzkovej spotreby.

## Vplyv na kredity

- Terajšia Cloud spotreba: 0,64 kreditu za mesiac, mesačná bezplatná kvóta je 40 kreditov.
- S nepretržitým behom by to bolo rádovo 3–8 kreditov mesačne.
- S obmedzeným oknom: približne 1–3 kredity mesačne v sezóne, mimo sezóny takmer nula.

## Čo obmedzenie znamená prakticky

- Zimné búrky (zriedkavé, ale existujú) a nočné búrky pred 10:00 sa **nezaznamenajú** a nevygenerujú automatické hlásenie.
- Stránka `/blesky` bude mimo okna prázdna, kým ju niekto neotvorí — vtedy sa načítava klientsky, ako doteraz.

## Technická časť

1. Preplánovať `pg_cron` úlohu `poll-lightning` na cron výraz s obmedzeným rozsahom:
   `* 10-23 * 4-9 *` — každú minútu, hodiny 10–23, mesiace apríl–september.
2. Ošetriť časové pásmo: `pg_cron` beží v UTC, Slovensko je UTC+2 (letný čas) — okno v cron výraze posunúť na `8-21` UTC, aby zodpovedalo 10:00–24:00 miestneho času.
3. Úlohy na čistenie (`cleanup-lightning-strikes`, `reports-purge-45min`) nechať bez zmeny — sú to lacné SQL príkazy bez HTTP volaní.
4. Overiť výsledný stav dotazom do `cron.job`.
