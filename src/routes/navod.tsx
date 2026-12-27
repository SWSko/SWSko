import { createFileRoute, Link, useLocation } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Bell,
  BellRing,
  ChevronDown,
  CircleHelp,
  CloudLightning,
  Download,
  Info,
  MapPin,
  Moon,
  Plus,
  Radar,
  Smartphone,
  Sparkles,
  Thermometer,
  UserCircle2,
} from "lucide-react";
import { ViewCounter } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";
import { HELP_GROUPS, HELP_TOPICS, type HelpTopic } from "@/lib/help";

const TITLE = "Návod — ako používať Severe Weather Slovakia";
const DESCRIPTION =
  "Jednoduchý návod pre nových návštevníkov SWS: mapy, radar, hlásenia, predpovede, profil a upozornenia na telefón.";

export const Route = createFileRoute("/navod")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/navod" },
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/navod" }],
  }),
  component: NavodPage,
});

/* ───────────────────────── obsah ───────────────────────── */

const TOC = [
  { id: "zaciatok", label: "Začni tu" },
  { id: "stranky", label: "Návod k stránkam" },
  { id: "upozornenia", label: "Upozornenia" },
  { id: "mobil", label: "Mobil a aplikácia" },
  { id: "udaje", label: "Ako čítať údaje" },
  { id: "otazky", label: "Časté otázky" },
];

const NOTIFICATIONS: { title: string; text: string; off?: boolean }[] = [
  {
    title: "Upozornenia na búrky",
    text: "Systém zachytí búrku v tvojom okrese alebo v susedných.",
  },
  { title: "Silný vietor", text: "Stanica SHMÚ nameria v tvojom okolí náraz nad 72 km/h." },
  { title: "Hlásenia z okolia", text: "Niekto z tvojho okolia nahlási búrku, krúpy či iný jav." },
  {
    title: "Flash news, predpovede, aktuality",
    text: "Keď zverejníme novú správu, predpoveď alebo článok.",
  },
  {
    title: "Hrozba mrazu",
    text: "Pri zemi klesá teplota k nule – pre záhradkárov a vodičov.",
    off: true,
  },
  {
    title: "Ranný súhrn",
    text: "Po siedmej ráno počasie na dnes v tvojom okrese.",
    off: true,
  },
  {
    title: "Zemetrasenia",
    text: "Otras v tvojej krajine alebo tesne za hranicou, na Slovensku od magnitúdy 2,5.",
    off: true,
  },
  {
    title: "Búrky z celého Slovenska",
    text: "Každá zachytená búrka bez ohľadu na okres.",
    off: true,
  },
];

const FAQ: { q: string; a: ReactNode }[] = [
  {
    q: "Musím sa registrovať?",
    a: "Nie. Všetky mapy, predpovede a články sú voľne dostupné a počasie môžeš hlásiť aj bez účtu. Účet (zdarma, e-mailom alebo cez Google) potrebuješ len na nastavenie okresu, upozornení na telefón a písanie do diskusie.",
  },
  {
    q: "Prečo mi nechodia upozornenia?",
    a: (
      <ol className="list-decimal space-y-1 pl-5">
        <li>Si prihlásený a v profile máš vyplnený „Môj okres“?</li>
        <li>Je daný typ upozornenia v profile zapnutý?</li>
        <li>Povolil si upozornenia v prehliadači aj v nastaveniach telefónu?</li>
        <li>Nemáš práve zapnuté tiché hodiny?</li>
        <li>V profile skús tlačidlo na skúšobné upozornenie.</li>
      </ol>
    ),
  },
  {
    q: "Ako nahlásim počasie?",
    a: "Na mobile ťukni na veľké tlačidlo + v spodnej lište, na počítači na Nahlásiť jav vpravo dole. Vyber obec, jav (napr. krúpy, búrka, sneh) a ak chceš, pridaj poznámku. Hlásenie hneď uvidia ostatní na mape.",
  },
  {
    q: "Stránka ukazuje staré údaje.",
    a: "Pozri čas merania pri mape – stanice a radar posielajú dáta každých 5–10 minút, niektoré krajiny menej často. Ak je stránka dlho otvorená, ťukni na tlačidlo obnovenia (šípky) v hlavičke – načíta najnovšiu verziu webu.",
  },
  {
    q: "Ako stiahnem obrázok mapy?",
    a: "Pri mapách, kde je to možné, nájdeš tlačidlo na stiahnutie. Vyberieš formát pre príspevok alebo Instagram Story a obrázok sa uloží do zariadenia – nikam sa sám nezverejní.",
  },
  {
    q: "Funguje to aj pre Česko, Rakúsko, Poľsko a Maďarsko?",
    a: "Áno. Prepínačom krajiny v hlavičke prepneš mapy, stanice a predpovede na danú krajinu. V profile si môžeš zvoliť aj domovský okres v zahraničí.",
  },
  {
    q: "Môžem sa spoľahnúť na upozornenia SWS?",
    a: "Upozornenia SWS sú doplnková služba. Pri nebezpečnom počasí vždy sleduj aj oficiálne výstrahy SHMÚ a pokyny záchranných zložiek. Hlásenie na mape nenahrádza tiesňové volanie 112.",
  },
];

/* ───────────────────────── stavebné prvky ───────────────────────── */

function SectionHead({
  id,
  icon,
  title,
  text,
}: {
  id: string;
  icon: ReactNode;
  title: string;
  text?: string;
}) {
  return (
    <div id={id} className="scroll-mt-32">
      <div className="flex items-center gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
          {icon}
        </span>
        <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h2>
      </div>
      {text && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{text}</p>}
    </div>
  );
}

function Step({
  n,
  title,
  text,
  to,
  cta,
}: {
  n: number;
  title: string;
  text: string;
  to: string;
  cta: string;
}) {
  return (
    <li className="flex flex-col rounded-2xl border border-border/60 bg-card/50 p-5">
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-primary text-sm font-bold text-primary-foreground">
        {n}
      </span>
      <h3 className="mt-3 font-semibold">{title}</h3>
      <p className="mt-1 flex-1 text-sm text-muted-foreground">{text}</p>
      <Link
        to={to}
        className="mt-4 inline-flex w-fit items-center rounded-lg border border-primary/40 px-3 py-1.5 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
      >
        {cta} →
      </Link>
    </li>
  );
}

/** Nápoveda k jednej stránke. Otvorí sa sama, keď sem vedie odkaz z otáznika (/navod#radar). */
function Topic({ topic, active }: { topic: HelpTopic; active: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!active) return;
    setOpen(true);
    const frame = requestAnimationFrame(() =>
      document.getElementById(topic.id)?.scrollIntoView({ block: "start" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [active, topic.id]);

  return (
    <details
      id={topic.id}
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className={`group scroll-mt-36 ${active ? "bg-primary/10" : "bg-card/30"}`}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 hover:bg-accent/20">
        <span className="min-w-0">
          <span className="block font-medium">{topic.title}</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">{topic.what}</span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-4 pb-4">
        <dl className="grid gap-3 sm:grid-cols-2">
          {topic.tips.map((tip) => (
            <div key={tip.title}>
              <dt className="text-sm font-semibold">{tip.title}</dt>
              <dd className="mt-0.5 text-sm text-muted-foreground">{tip.text}</dd>
            </div>
          ))}
        </dl>
        <Link
          to={topic.to}
          className="mt-4 inline-flex w-fit items-center rounded-lg border border-primary/40 px-3 py-1.5 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
        >
          Otvoriť stránku →
        </Link>
      </div>
    </details>
  );
}

/* ───────────────────────── stránka ───────────────────────── */

function NavodPage() {
  const location = useLocation();
  const hash = location.hash.replace(/^#/, "");
  const shareUrl = `https://swsko.sk${location.pathname}`;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      {/* Hlavička */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Návod</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Ako používať SWS</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Severe Weather Slovakia ukazuje počasie naživo – radar, blesky, merania staníc a
            hlásenia ľudí – a vie ťa upozorniť na telefóne, keď sa k tebe niečo blíži.
          </p>
        </div>
        <ShareButtons url={shareUrl} title={TITLE} variant="compact" />
      </header>

      <nav
        aria-label="Obsah návodu"
        className="mt-6 overflow-x-auto rounded-xl border border-border/60 bg-card/30 px-2 py-2"
      >
        <ul className="flex gap-1.5 whitespace-nowrap">
          {TOC.map((t) => (
            <li key={t.id}>
              <a
                href={`#${t.id}`}
                className="inline-block rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
              >
                {t.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-10 space-y-16">
        {/* 1. Začni tu */}
        <section>
          <SectionHead
            id="zaciatok"
            icon={<Sparkles className="h-5 w-5" />}
            title="Začni za 3 kroky"
            text="Nemusíš nič nastavovať – mapy fungujú hneď. Ak chceš upozornenia pre svoje miesto, stačia dve minúty."
          />
          <ol className="mt-5 grid gap-4 md:grid-cols-3">
            <Step
              n={1}
              title="Pozri, čo sa deje"
              text="Otvor radar alebo blesky. Na úvodnej stránke nájdeš najteplejšie a najchladnejšie miesto, flash news a upozornenia SWS."
              to="/radar"
              cta="Otvoriť radar"
            />
            <Step
              n={2}
              title="Nastav si svoj okres"
              text="Prihlás sa (zdarma) a v profile vyber „Môj okres“. Pridať môžeš aj 3 obľúbené miesta, napr. chatu."
              to="/profil"
              cta="Otvoriť profil"
            />
            <Step
              n={3}
              title="Zapni upozornenia"
              text="V profile povoľ upozornenia a vyber, o čom chceš vedieť – búrky, zrážky, vietor, mráz…"
              to="/profil"
              cta="Nastaviť upozornenia"
            />
          </ol>
        </section>

        {/* 2. Návod k stránkam – rovnaké texty ukazuje otáznik v hlavičke */}
        <section>
          <SectionHead
            id="stranky"
            icon={<CircleHelp className="h-5 w-5" />}
            title="Návod k stránkam"
            text="Rovnakú nápovedu máš na každej stránke pod otáznikom v hlavičke. Ťukni na názov a rozbalí sa."
          />
          <div className="mt-5 space-y-8">
            {HELP_GROUPS.map((g) => (
              <div key={g.id}>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {g.title}
                </h3>
                <div className="mt-3 divide-y divide-border/60 overflow-hidden rounded-xl border border-border/60">
                  {HELP_TOPICS.filter((t) => t.group === g.id).map((t) => (
                    <Topic key={t.id} topic={t} active={hash === t.id} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Upozornenia */}
        <section>
          <SectionHead
            id="upozornenia"
            icon={<BellRing className="h-5 w-5" />}
            title="Upozornenia na telefón"
            text="Prídu ako bežná notifikácia, aj keď stránku nemáš otvorenú. Každý typ si zapneš alebo vypneš v profile zvlášť."
          />
          <div className="mt-5 overflow-hidden rounded-xl border border-border/60">
            <ul className="divide-y divide-border/60">
              {NOTIFICATIONS.map((n) => (
                <li key={n.title} className="flex items-start gap-3 bg-card/30 px-4 py-3">
                  <Bell className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{n.title}</span>
                      {n.off && (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                          treba zapnúť
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{n.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="flex gap-3 rounded-xl border border-border/60 bg-card/30 p-4 text-sm">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p className="text-muted-foreground">
                <span className="font-medium text-foreground">Pre ktoré miesto?</span> Podľa „Môj
                okres“ v profile a tvojich obľúbených miest. Bez nastaveného okresu ti miestne
                upozornenia nemajú kam smerovať.
              </p>
            </div>
            <div className="flex gap-3 rounded-xl border border-border/60 bg-card/30 p-4 text-sm">
              <Moon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p className="text-muted-foreground">
                <span className="font-medium text-foreground">Tiché hodiny.</span> Nastav si napr.
                22:00–7:00 a v noci ťa nič nezobudí – okrem nebezpečných javov, ak to povolíš.
              </p>
            </div>
          </div>
        </section>

        {/* 4. Mobil */}
        <section>
          <SectionHead
            id="mobil"
            icon={<Smartphone className="h-5 w-5" />}
            title="Na mobile a ako aplikácia"
          />
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-card/40 p-4 text-sm">
              <h3 className="font-semibold">Spodná lišta</h3>
              <p className="mt-1 text-muted-foreground">
                Tu a teraz, veľké <Plus className="inline h-3.5 w-3.5" /> na hlásenie počasia a
                Nahlásiť chybu. Mapy máš hore pod hlavičkou, všetko ostatné v menu.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/40 p-4 text-sm">
              <h3 className="font-semibold">Android</h3>
              <p className="mt-1 text-muted-foreground">
                Nainštaluj si aplikáciu SWS pre Android alebo v Chrome otvor ponuku ⋮ → „Pridať na
                plochu“. Upozornenia fungujú v oboch prípadoch.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/40 p-4 text-sm">
              <h3 className="font-semibold">iPhone a iPad</h3>
              <p className="mt-1 text-muted-foreground">
                V Safari ťukni na Zdieľať → „Pridať na plochu“ a SWS otvor z plochy. Až potom ti
                iPhone dovolí zapnúť upozornenia.
              </p>
            </div>
          </div>
          <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            Keď vydáme novú verziu, dole sa ukáže lišta „K dispozícii je nová verzia“ – ťukni na ňu
            a uvidíš, čo je nové.
          </p>
        </section>

        {/* 5. Ako čítať údaje */}
        <section>
          <SectionHead id="udaje" icon={<Info className="h-5 w-5" />} title="Ako čítať údaje" />
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {[
              {
                icon: Thermometer,
                title: "Sleduj čas merania",
                text: "Každá hodnota má čas. Stanice a radar sa obnovujú približne každých 5–10 minút.",
              },
              {
                icon: Radar,
                title: "Radar nie je zrážkomer",
                text: "Farba na radare ukazuje intenzitu zrážok v oblaku. Koľko naozaj spadlo, ukazujú úhrny staníc v Zrážkach.",
              },
              {
                icon: CloudLightning,
                title: "Chýbajúca hodnota ≠ nula",
                text: "Nie každá stanica meria všetko. Prázdne políčko znamená, že údaj nemáme, nie že je nula.",
              },
              {
                icon: Download,
                title: "Predpoveď je odhad",
                text: "Modelová predpoveď nie je meranie. Pri búrkach ju vždy porovnaj s radarom a bleskami.",
              },
            ].map((t) => (
              <li
                key={t.title}
                className="flex gap-3 rounded-xl border border-border/60 bg-card/30 p-4"
              >
                <t.icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div>
                  <h3 className="font-medium">{t.title}</h3>
                  <p className="mt-0.5 text-sm text-muted-foreground">{t.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            SWS je doplnková služba. Pri nebezpečnom počasí sleduj oficiálne výstrahy SHMÚ a v
            ohrození volaj 112.
          </p>
        </section>

        {/* 6. Časté otázky */}
        <section>
          <SectionHead
            id="otazky"
            icon={<UserCircle2 className="h-5 w-5" />}
            title="Časté otázky"
          />
          <div className="mt-5 divide-y divide-border/60 overflow-hidden rounded-xl border border-border/60">
            {FAQ.map((f) => (
              <details key={f.q} className="group bg-card/30">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium hover:bg-accent/20">
                  {f.q}
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-4 pb-4 text-sm text-muted-foreground">{f.a}</div>
              </details>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-14 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/60 bg-card/50 p-6">
        <div>
          <h2 className="font-semibold">Nenašiel si odpoveď?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Napíš nám alebo sa opýtaj v diskusii.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/kontakt"
            className="inline-flex items-center rounded-lg bg-gradient-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            Kontaktovať nás
          </Link>
          <Link
            to="/diskusia"
            className="inline-flex items-center rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-accent/40"
          >
            Diskusia
          </Link>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
        <ViewCounter type="page" id="navod" />
        <ShareButtons url={shareUrl} title={TITLE} variant="default" />
      </div>
    </div>
  );
}
