## Prečo prepis a nie "upratanie"

Tvoj web má momentálne:
- `index.php` — ~2 750 riadkov (routing + OG tagy + DB dopyty)
- `style.css` — ~10 400 riadkov
- `script.js` — ~11 500 riadkov (všetko v jednom súbore: mapa, radar, snehová mapa, encyklopédia, aktuality, profily, komentáre, admin, chat, diskusia, rebríček…)

Tento Lovable projekt beží na úplne inom stacku (React + TanStack Start + Lovable Cloud), takže "upratať PHP + jeden JS" tu nie je možné — modernizácia = **prepísať web nanovo** s rovnakým vzhľadom a funkciami. Výhody: automatický code-splitting (každá sekcia sa načíta zvlášť), SSR pre SEO, moderný DB layer namiesto MySQL + PHP.

## Cieľový stack

- **Frontend**: React + TanStack Start (SSR, per-route splitting, rýchle načítanie)
- **Backend / DB**: Lovable Cloud (nahrádza MySQL + PHP API)
- **Štýl**: zachovaný tmavý modrý dizajn (`#0b1015`, `#151f2b`, akcent `#5dade2`), prevedený na Tailwind design tokeny
- **Mapy**: Leaflet (client-only) pre výstrahy, radar, snehovú mapu
- **Ikony**: lucide-react namiesto FontAwesome (menší bundle)

## Sekcie identifikované v starom kóde

Výstrahy/hlásenia, radar, snehová mapa (kreslenie), predpoveď, aktuality, SWSkopédia (encyklopédia), profily, komentáre, diskusia, chat, rebríček, história, admin panel, návod, kontakt, legal.

## Plán po krokoch

Každý krok = samostatná správa, aby to bolo zvládnuteľné a rýchlo viditeľné.

**Krok 1 — Základ (tento krok, po schválení):**
1. Aktivovať Lovable Cloud (DB + auth + storage)
2. Nastaviť design system v `src/styles.css` — tmavý modrý štýl ako CSS premenné (background `#0b1015`, surface `#151f2b`, primary `#5dade2`, Inter font)
3. Root layout s hlavičkou + navigáciou + päticou
4. Homepage (index) s hero sekciou v novom štýle a rozcestníkom
5. Prázdne route súbory pre hlavné sekcie (`/vystrahy`, `/radar`, `/aktuality`, `/encyklopedia`, `/profil`) — každá s vlastným `head()` pre SEO

**Krok 2 — Aktuality + SWSkopédia** (najdôležitejšie pre SEO, obsahové stránky s DB)
**Krok 3 — Výstrahy + mapa** (Leaflet, real-time hlásenia)
**Krok 4 — Používateľské účty + profily + komentáre**
**Krok 5 — Radar, snehová mapa, predpoveď**
**Krok 6 — Rebríček, história, admin, ostatné**
**Krok 7 — Migrácia dát z MySQL** (SQL export → import do Cloud)

## Otázky pred štartom

1. Máš dump/export starej MySQL databázy? (potrebné pre Krok 7 — inak sa začne s prázdnymi tabuľkami)
2. Doména — chceš neskôr web presunúť pod pôvodnú doménu?
3. Používatelia sa budú prihlasovať znovu, alebo chceš zachovať staré heslá? (Staré PHP heslá sa zvyčajne dajú migrovať len ako "resetovať pri prvom prihlásení".)

**Po schválení začnem Krokom 1.**