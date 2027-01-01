import { createFileRoute, Link } from "@tanstack/react-router";
import {
  RadioIcon,
  CloudSunIcon,
  CloudHailIcon,
  CloudLightningIcon,
  NewspaperIcon,
  BookOpenIcon,
  BarChart3Icon,
  RadarIcon,
  TargetIcon,
  WindIcon,
  Share2Icon,
  PencilRulerIcon,
  LayersIcon,
  LayoutGridIcon,
  LineChartIcon,
  SnowflakeIcon,
  MapPinnedIcon,
  MessageSquareWarningIcon,
  BellRingIcon,
  ActivityIcon,
  SparklesIcon,
  BugIcon,
  ClapperboardIcon,
} from "lucide-react";

type AdminTab = (typeof GROUPS)[number]["id"];
const isAdminTab = (v: unknown): v is AdminTab =>
  typeof v === "string" && GROUPS.some((g) => g.id === v);

export const Route = createFileRoute("/_authenticated/admin/")({
  validateSearch: (search: Record<string, unknown>): { tab?: AdminTab } =>
    isAdminTab(search["tab"]) ? { tab: search["tab"] } : {},
  component: AdminHome,
  head: () => ({
    meta: [
      { title: "Administrácia | Severe Weather Slovakia" },
      {
        name: "description",
        content: "Správa obsahu — flash news, predpovede, aktuality a SWSkopédia.",
      },
    ],
  }),
});

const GROUPS = [
  {
    id: "pocasie",
    tab: "Počasie",
    title: "Počasie na webe",
    desc: "Čo vidia návštevníci a čo im chodí ako upozornenie",
    sections: [
      {
        to: "/admin/flash",
        label: "Flash news",
        desc: "Krátke aktuálne správy na hlavnej stránke",
        icon: RadioIcon,
      },
      {
        to: "/admin/predpovede",
        label: "Predpovede",
        desc: "Text a obrázok aktuálnej predpovede",
        icon: CloudSunIcon,
      },
      {
        to: "/admin/upozornenia",
        label: "Upozornenia po okresoch",
        desc: "Búrky, dážď, sneh a vietor klikaním na okresy, zverejnenie na úvode",
        icon: CloudLightningIcon,
      },
      {
        to: "/admin/burky",
        label: "Predpoveď búrok a snehu",
        desc: "Mapy predpovede búrok a snehu na úvodnej stránke a ich platnosť",
        icon: CloudLightningIcon,
      },
      {
        to: "/admin/mraz",
        label: "Upozornenia na mráz",
        desc: "Push pri poklese prízemnej teploty – zapnutie a prah",
        icon: SnowflakeIcon,
      },
    ],
  },
  {
    id: "obsah",
    tab: "Články a FB",
    title: "Články a Facebook",
    desc: "Aktuality, encyklopédia a príspevky na Facebook",
    sections: [
      { to: "/admin/articles", label: "Aktuality", desc: "Články a novinky", icon: NewspaperIcon },
      {
        to: "/admin/encyklopedia",
        label: "SWSkopédia",
        desc: "Encyklopedické heslá",
        icon: BookOpenIcon,
      },
      {
        to: "/admin/facebook",
        label: "Facebook",
        desc: "Zapnutie/vypnutie automatického uverejňovania a ručné zverejnenie",
        icon: Share2Icon,
      },
    ],
  },
  {
    id: "obrazky",
    tab: "Obrázky",
    title: "Obrázky na stiahnutie",
    desc: "Mapy, grafy a grafika na zdieľanie",
    sections: [
      {
        to: "/admin/pribeh",
        label: "Príbeh počasia",
        desc: "Z vetra, búrok, zrážok alebo teplôt za zvolený čas spraví stránku na web, obrázky a videá na FB a Instagram",
        icon: ClapperboardIcon,
      },
      {
        to: "/admin/tvorba-predpovede",
        label: "Tvorba predpovede",
        desc: "Vygeneruj grafiku predpovede s mapou, teplotami a vetrom",
        icon: PencilRulerIcon,
      },
      {
        to: "/admin/kolaz",
        label: "Koláž z máp",
        desc: "Spojí 2 až 4 mapy (napr. vietor a zmenu tlaku) do jedného obrázka na stiahnutie",
        icon: LayoutGridIcon,
      },
      {
        to: "/admin/ai-obrazok",
        label: "AI obrázok z dát",
        desc: "Napíš zadanie (napr. teplota na Chopku za 24 h) a vznikne graf z meraní SHMÚ na stiahnutie",
        icon: SparklesIcon,
      },
      {
        to: "/admin/vietor",
        label: "Denné nárazy vetra",
        desc: "Mapa s maximálnymi nárazmi staníc za zvolený deň na stiahnutie",
        icon: WindIcon,
      },
      {
        to: "/admin/krupy",
        label: "Mapa krúp",
        desc: "Hlásenia krúp s fotkou a veľkosťou na mape okresov, tri najväčšie a obrázok na stiahnutie",
        icon: CloudHailIcon,
      },
    ],
  },
  {
    id: "modely",
    tab: "Modely",
    title: "Modely a podklady",
    desc: "Podklady pre tvorbu predpovede",
    sections: [
      {
        to: "/admin/model-aladin",
        label: "Model ALADIN (rozšírený)",
        desc: "Vrstvy ako na webe + izotermy, rosný bod, prízemný vietor, nulová izoterma, strih vetra 0–1/0–3/0–6 km",
        icon: CloudSunIcon,
      },
      {
        to: "/admin/model-icon-eu",
        label: "Model ICON-EU (rozšírený)",
        desc: "To isté pre ICON-EU (DWD) na 5 dní: vrstvy webu + výškové polia, CAPE/CIN, DCAPE, ECAPE",
        icon: CloudSunIcon,
      },
      {
        to: "/admin/model-ecmwf",
        label: "Model ECMWF IFS (výškové polia)",
        desc: "Výškové polia ako pri ALADIN a ICON-EU na 7,5 dňa: strih vetra, nulová izoterma, indexy lability, CAPE/CIN, DCAPE, ECAPE",
        icon: CloudSunIcon,
      },
      {
        to: "/admin/model-dwd",
        label: "Ďalšie modely DWD",
        desc: "ICON-D2 a RUC (búrky, radar, blesky), ansámbel EPS (pravdepodobnosti), globálny ICON do +180 h aj s výškovými poľami, AICON, saharský prach",
        icon: CloudSunIcon,
      },
      {
        to: "/admin/vyskove-mapy",
        label: "Výškové mapy",
        desc: "Teplota a geopotenciál 850/700/500 hPa nad Európou (GFS, ECMWF, ICON)",
        icon: LayersIcon,
      },
      {
        to: "/admin/aerologia",
        label: "Aerologické merania",
        desc: "Skew-T diagramy rádiosondáží (Viedeň, Prostějov, Budapešť a ďalšie)",
        icon: LineChartIcon,
      },
      {
        to: "/admin/vyhodnotenie-predpovedi",
        label: "Vyhodnotenie predpovedí",
        desc: "Ktorý model trafil teplotu, vietor a zrážky najpresnejšie podľa staníc SHMÚ",
        icon: TargetIcon,
      },
    ],
  },
  {
    id: "statistiky",
    tab: "Štatistiky",
    title: "Štatistiky",
    desc: "Návštevnosť, používatelia, hlásenia a upozornenia",
    sections: [
      {
        to: "/admin/statistiky",
        label: "Štatistiky čítanosti",
        desc: "Top články a počty prečítaní podľa sekcií a obdobia",
        icon: BarChart3Icon,
      },
      {
        to: "/admin/registrovani",
        label: "Registrovaní používatelia",
        desc: "Mapa a heat mapa registrovaných podľa okresov a ich aktivity",
        icon: MapPinnedIcon,
      },
      {
        to: "/admin/hlasenia-statistika",
        label: "Štatistika hlásení",
        desc: "Koľko hlásení ľudia posielajú, akého typu, z ktorých okresov a kedy",
        icon: MessageSquareWarningIcon,
      },
      {
        to: "/admin/upozornenia-statistika",
        label: "Prehľad upozornení",
        desc: "Odberatelia upozornení, ich nastavenia a kam upozornenia odišli",
        icon: BellRingIcon,
      },
    ],
  },
  {
    id: "system",
    tab: "Systém",
    title: "Systém",
    desc: "Nastavenie radaru, stav zdrojov dát a chyby webu",
    sections: [
      {
        to: "/admin/radar-tuning",
        label: "Doladenie radaru",
        desc: "Live nastavenie prahov zobrazenia zrážok",
        icon: RadarIcon,
      },
      {
        to: "/admin/stanice",
        label: "Stav staníc",
        desc: "Čerstvosť a úplnosť meraní staníc v SK, CZ, AT, PL a HU",
        icon: ActivityIcon,
      },
      {
        to: "/admin/chyby",
        label: "Nahlásené chyby",
        desc: "Chyby webu, ktoré poslali návštevníci",
        icon: BugIcon,
      },
    ],
  },
] as const;

function AdminHome() {
  const navigate = Route.useNavigate();
  const { tab } = Route.useSearch();
  const active = GROUPS.find((g) => g.id === tab) ?? GROUPS[0];
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Administrácia</h1>
      <p className="mt-1 text-sm text-muted-foreground">Vyber sekciu, ktorú chceš spravovať.</p>
      <div
        role="tablist"
        aria-label="Kategórie administrácie"
        className="mt-6 grid grid-cols-3 gap-1 rounded-lg sm:flex border border-border bg-card/50 p-1"
      >
        {GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            role="tab"
            aria-selected={active.id === g.id}
            onClick={() => void navigate({ search: { tab: g.id }, replace: true })}
            className={`flex-1 whitespace-nowrap rounded-md px-1 py-2 sm:px-3 text-sm font-semibold transition ${active.id === g.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {g.tab}
          </button>
        ))}
      </div>
      {[active].map((g) => (
        <section key={g.id} role="tabpanel" className="mt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-foreground">
            {g.title}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{g.desc}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {g.sections.map((s) => (
              <Link
                key={s.to}
                to={s.to}
                className="group rounded-xl border border-border/60 bg-card/50 p-4 transition-colors hover:border-primary/60 hover:bg-accent/30"
              >
                <s.icon className="h-5 w-5 text-primary" />
                <div className="mt-2 text-sm font-semibold">{s.label}</div>
                <div className="mt-1 text-xs text-muted-foreground">{s.desc}</div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
