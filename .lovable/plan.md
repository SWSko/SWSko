# Kontrola webu, upozornení a hlásení pre všetky krajiny

## Čo som už zistil (dáta za posledných 7 dní / 24 h)

- Web sa zostavuje bez chýb, v prehliadači nie sú zaznamenané chyby.
- Väčšina automatických úloh beží spoľahlivo (stanice SK/CZ/AT/PL/HU, zrážky pre všetkých 5 krajín, vietor, horúčava, extrémy, Facebook).
- **Blesky nefungujú:** úloha na sťahovanie bleskov za 24 h ani raz neskončila úspešne a v databáze nie je za 2 dni žiadny výboj. Preto nevznikajú automatické búrky ani upozornenia na búrky (posledná búrka bola len v ČR).
- **Hlásenia od ľudí miznú po cca 45 minútach** (napr. Hmla Ružomberok dnes 8:53 → zmizla 9:40). Automatické aj ručné hlásenia sa mažú rovnako rýchlo — pravdepodobne príliš krátko.
- **Opakujúce sa hlásenia:** „Mráz" na SK vzniklo 237-krát, ale len v 7 okresoch; „Dážď" okolo 1 000-krát v SK aj CZ. To znamená, že to isté hlásenie sa každú hodinu zmaže a vytvorí nanovo — a s každým novým môže odísť aj nové upozornenie.
- Rozdiely medzi krajinami: búrky zo bleskov len v ČR, Poľsko/Maďarsko majú málo hlásení vetra (očakávané — PL nemerá nárazy priamo).

## Čo urobím

1. **Blesky** — zistiť, prečo sťahovanie nedobehne (časový limit / zdroj), opraviť a overiť, že pribúdajú výboje a vznikajú búrky pre všetky krajiny.
2. **Dĺžka platnosti hlásení** — ručné hlásenia nechať dlhšie (návrh: 3 h), automatické predĺžiť, kým jav trvá, namiesto mazania a znovuvytvárania.
3. **Duplicity a spam upozornení** — pri pokračujúcom jave (mráz, dážď, vietor) len obnoviť existujúce hlásenie, nové upozornenie poslať iba pri novom jave alebo zosilnení.
4. **Upozornenia** — prejsť cielenie: okres + susedné, krajina z profilu, „celé Slovensko", tiché hodiny, závažnosť; skontrolovať, že sa neposielajú duplicitne a že odhlásené zariadenia sa čistia.
5. **Prehliadka stránok** — prejsť v prehliadači hlavné stránky každej krajiny (počasie, radar, zrážky, blesky, vietor, hlásenia) na počítači aj mobile a opraviť nájdené chyby.
6. Na záver krátky prehľad, čo bolo opravené.

## Otázka na teba
Ako dlho majú byť hlásenia od ľudí viditeľné? Navrhujem 3 hodiny (napíš, ak chceš inak).

## Technická časť
- `job_runs`: lightning-poll 0 ok / 2 „nedokončená"; `lightning_strikes` prázdne 48 h — skontrolovať `src/routes/api/public/hooks/lightning-poll.ts`, rozšírený BBOX (5 krajín) môže predlžovať beh nad limit.
- Archivácia hlásení (priemer 0,5–0,8 h od vzniku) — nájsť cleanup job / trigger `archive_deleted_report` a expiračnú logiku v `*-auto.server.ts`, `precip.server.ts`, `lightning.server.ts`.
- Dedup cez `auto_key`: update `updated_at` namiesto delete+insert; push iba pri novom kľúči alebo vyššej závažnosti (`push-targeting.server.ts`).
