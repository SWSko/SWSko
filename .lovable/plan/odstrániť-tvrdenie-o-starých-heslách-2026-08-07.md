# Odstrániť tvrdenie o starých heslách

## Stav (overené v databáze)
- V tabuľke profilov je 54 účtov a **žiadny** z nich nemá uložený starý (migrovaný) hash hesla.
- Prihlásenie starým heslom teda dnes reálne nemôže fungovať pre nikoho — veta v Návode je zavádzajúca.

## Čo urobím
1. V sekcii Návod na použitie (`src/routes/navod.tsx`) odstránim vetu „Ak ste mali účet na pôvodnom webe, funguje aj vaše staré heslo." a nahradím ju pokynom, že účet si treba vytvoriť nanovo (e-mail + heslo alebo Google), prípadne použiť obnovu hesla.
2. Nechám nedotknutú prihlasovaciu logiku — záložná cesta pre staré heslá je neškodná (bez hashov sa nikdy nespustí).

## Voliteľné (poviem, ak budeš chcieť)
- Úplne odstrániť starý migračný kód (`/api/public/legacy-login`, volanie v `src/routes/auth.tsx`, migračný endpoint) a stĺpec so starým hashom z databázy — sprehľadní to projekt, ale je to väčší zásah.
