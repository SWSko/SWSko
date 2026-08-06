# Upozornenia na nový obsah (zvonček + push)

Keď admin pridá **novú predpoveď**, **flash news** alebo **aktualitu**, používatelia dostanú upozornenie — v appke aj do telefónu/prehliadača.

## 1. Zvonček v hlavičke

- Ikona zvončeka v hornej lište s červenou bublinou = počet nových položiek.
- Po kliknutí sa rozbalí panel s poslednými ~15 upozorneniami (typ, nadpis, čas), kliknutie vedie priamo na obsah.
- Prečítané sa pamätajú v prehliadači (funguje aj bez prihlásenia), po otvorení panela bublina zmizne.
- Dáta sa načítavajú spolu s ostatným obsahom, obnova každých pár minút — žiadna extra záťaž.

## 2. Push notifikácie do telefónu

- V paneli zvončeka pribudne prepínač „Zapnúť upozornenia na telefón".
- Prehliadač si vypýta povolenie, odber sa uloží na server.
- Funguje pre všetkých návštevníkov (netreba účet). Na iPhone je nutné mať appku pridanú na plochu — to používateľovi zobrazíme ako hlášku.
- V paneli sa dá odber kedykoľvek vypnúť.
- Pri publikovaní novej predpovede/flash/aktuality server rozpošle notifikáciu s nadpisom a odkazom.
- Neplatné/expirované odbery sa automaticky mažú.

## 3. Admin

- Pri ukladaní predpovede/flash/aktuality zaškrtávacie pole „Odoslať upozornenie" (predvolene zapnuté pri novom obsahu, vypnuté pri úprave).

## Technická časť

- **DB (migrácia)**: tabuľka `notifications` (typ, title, body, url, created_at) — verejné SELECT; tabuľka `push_subscriptions` (endpoint, p256dh, auth, created_at) — INSERT/DELETE cez server, žiadny verejný SELECT. GRANT + RLS podľa štandardu.
- **Trigger/serverová logika**: po vložení riadku do `forecasts`, `flash_news`, `articles` sa vytvorí záznam v `notifications` a server rozpošle web push.
- **Web Push bez Firebase**: VAPID kľúčový pár vygenerovaný a uložený ako secrets (`VAPID_PUBLIC_KEY` verejný, `VAPID_PRIVATE_KEY` tajný). Odosielanie cez Workers-kompatibilnú knižnicu s WebCrypto (`@block65/webcrypto-web-push`) — žiadne Node-only balíky.
- **Service worker**: `public/push-sw.js` len pre `push` + `notificationclick` (žiadne cachovanie app shellu, aby sa neriskovali zastarané verzie). Registrácia iba v produkcii, nie v preview/iframe.
- **Serverové funkcie**: `src/lib/notifications.functions.ts` — `listNotifications`, `subscribePush`, `unsubscribePush`, `getVapidPublicKey`; rozposielanie z admin akcií pri publikovaní.
- **UI**: `src/components/NotificationBell.tsx` v hlavičke `__root.tsx`.
