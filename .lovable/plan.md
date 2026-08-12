# Tlačidlá zdieľania + úprava menu

## 1. Nový komponent ShareButtons
Jeden znovupoužiteľný komponent (`src/components/ShareButtons.tsx`) s ikonami:
- Facebook, X/Twitter, WhatsApp, Telegram, Messenger, E-mail
- „Kopírovať odkaz“ (potvrdenie cez toast)
- Na mobiloch navyše natívne systémové zdieľanie (Web Share API) — cez neho ide aj Instagram, keďže Instagram nemá webový share odkaz

Varianty: kompaktný riadok ikon (pod obsahom) a menší inline variant.

## 2. Kde sa tlačidlá pridajú
- Aktualita – detail (`/aktuality/<slug>`)
- Predpoveď – detail (`/predpovede/<id>`)
- SWSkopédia – detail hesla (`/encyklopedia/<slug>`)
- Diskusia – detail vlákna (`/diskusia/<slug>`)
- Návod (`/navod`)
- Stránky máp (Hlásenia, Blesky, Vietor, Zrážky, Radar) a Aktuálne teploty — zdieľanie odkazu na mapu vedľa tlačidiel na stiahnutie obrázka
- Astronómia (`/obloha`)

Nepridáva sa tam, kde to nedáva zmysel: prihlásenie, profil, admin, právne stránky.

## 3. Úprava menu
- **Aktuality** sa presunú zo skupiny „Komunita“ do hlavného menu (samostatná položka). V skupine Komunita ostane SWSkopédia a Diskusia.
- **Návod** sa odstráni z hlavného menu a presunie sa do používateľskej časti — medzi „Profil“ a „Odhlásiť“ (v desktopovej aj mobilnej verzii).

## Technické detaily
- Zdieľaný odkaz sa skladá z `https://swsko.sk` + aktuálna cesta; titulok berieme z titulku stránky/článku.
- Web Share API sa volá až po hydratácii (kontrola `navigator.share`), inak fallback na klasické odkazy.
- Žiadne zmeny v databáze ani v serverovej logike.
