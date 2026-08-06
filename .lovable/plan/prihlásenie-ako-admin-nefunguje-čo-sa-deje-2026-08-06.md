# Prihlásenie ako admin nefunguje — čo sa deje

Databáza funguje správne. Problém je v právach tvojho účtu.

## Čo som zistil

- Si prihlásený cez Google (ralbovsky.tomino@gmail.com) — prihlásenie samotné funguje, session sa načíta.
- V tabuľke rolí je 5 účtov s rolou `admin`, ale **tvoj Google účet medzi nimi nie je**. Preto ti admin sekcie (napr. `/admin/flash`) nefungujú.
- Tvoj účet zároveň **nemá záznam v tabuľke profilov** (1373 profilov je z migrácie starého webu, nový Google účet si vlastný profil nevytvoril). Nové registrácie teda ostávajú bez profilu.
- Tabuľka flash news je prázdna — nie je to chyba, len tam zatiaľ nič nie je (a bez admin roly nemáš ako pridať).

## Čo navrhujem urobiť

1. **Prideliť tvojmu účtu rolu admin** — po tom uvidíš admin sekcie a budeš môcť pridávať flash news, predpovede, články.
2. **Automatické vytvorenie profilu pri registrácii** — databázový trigger, ktorý pri každom novom účte (Google aj e-mail) založí profil s menom a avatarom z prihlasovacieho účtu. Doplní sa aj chýbajúci profil pre tvoj existujúci účet.
3. **Zrozumiteľná hláška namiesto tichého zlyhania** — ak sa niekto bez práv dostane na admin stránku, uvidí jasné "Nemáš oprávnenie" namiesto prázdnej stránky.
4. **Odkaz na Admin v menu** — viditeľný len pre adminov/moderátorov, aby si sa nemusel preklikávať cez URL.

## Technické detaily

- Migrácia: `INSERT` do `public.user_roles` pre tvoj `user_id` s rolou `admin`; trigger `on_auth_user_created` → `SECURITY DEFINER` funkcia `handle_new_user()`, ktorá vloží riadok do `public.profiles` (id, display_name a avatar z `raw_user_meta_data`), `ON CONFLICT DO NOTHING`.
- Frontend: hook na čítanie rolí cez existujúcu funkciu `has_role`, gate v admin routách a podmienený odkaz v hlavičke.
