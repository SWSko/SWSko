import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink, GraduationCap, Newspaper, Tv } from "lucide-react";

export const Route = createFileRoute("/media")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/media" },
      { title: "Médiá — Severe Weather Slovakia" },
      {
        name: "description",
        content: "Rozhovory, reportáže a prednášky tímu Severe Weather Slovakia.",
      },
      { property: "og:title", content: "Severe Weather Slovakia v médiách" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/media" }],
  }),
  component: MediaPage,
});

type Kind = "tv" | "clanok" | "prednaska";

type Item = {
  kind: Kind;
  title: string;
  source: string;
  /** ISO dátum alebo len rok; prázdne, ak nie je známy */
  date?: string;
  note: string;
  href: string;
  image?: string;
};

/** Len výstupy, kde SWS vystupuje (rozhovor, reportáž, prednáška) – nie citácie príspevkov. */
const ITEMS: Item[] = [
  {
    kind: "clanok",
    title: "Lovec búrok: Ženy mi píšu, či majú vyvesiť bielizeň alebo či sa im oplatí umývať okná",
    source: "Petržalka.sk",
    date: "2026-02-20",
    note: "Tomáš Ralbovský o detskom strachu z búrok, nebezpečných chvíľach a o tom, prečo pred búrkou nikdy neutekať.",
    href: "https://www.petrzalka.sk/2026-02-20-lovec-burok-zeny-mi-pisu-ci-maju-vyvesit-bielizen-alebo-ci-sa-im-oplati-umyvat-okna/",
    image: "https://www.petrzalka.sk/wp-content/uploads/2026/02/burky-np.png",
  },
  {
    kind: "clanok",
    title: "Ako malý sa búrok bál, teraz ich loví",
    source: "Denník N",
    date: "2025-06-20",
    note: "Tomáš Ralbovský o vzniku Severe Weather Slovakia, sne vidieť tornádo a zásahu „Dankovho“ stožiara.",
    href: "https://dennikn.sk/4703703/ako-maly-sa-burok-bal-teraz-ich-lovi-pri-zasahu-dankovho-stoziara-bol-od-blesku-par-metrov/",
    image:
      "https://img.dennikn.sk/wp-static/2025/06/TBEN5072-copy.jpg?w=2400&h=1260&fit=crop-top&fm=png&markx=10w&marky=5w&markpos=bottom-right&markw=15w&mark=2022/02/n-512.png&s=6487fe2b8c512b8dfa3c460d81ccf946",
  },
  {
    kind: "tv",
    title: "Lovec búrok: Mokré skaly sú často vodivé, blesk sa vie doplaziť stovky metrov",
    source: "Video SME",
    date: "2023",
    note: "Tomáš Ralbovský o najčastejších chybách počas búrky a o ochrane spotrebičov doma.",
    href: "https://video.sme.sk/c/23197743/lovec-burok-mokre-skaly-su-casto-vodive-blesk-sa-vie-doplazit-stovky-metrov-a-zasiahnut-turistu.html",
  },
  {
    kind: "clanok",
    title: "Lovec búrok: Fotenie a filmovanie bleskov pri okne sa môže skončiť aj veľmi zle",
    source: "Korzár SME",
    date: "2021",
    note: "Tomáš Ralbovský o supercelách, tornádach a o tom, prečo nefotiť blesky z okna.",
    href: "https://korzar.sme.sk/c/22703002/lovec-burok-fotenie-a-filmovanie-bleskov-pri-okne-sa-moze-skoncit-aj-velmi-zle.html",
  },
  {
    kind: "clanok",
    title: "Lovec búrok: Búrka dokáže vzniknúť priamo nad našou hlavou do 15 minút",
    source: "ZDRAVIE.sk",
    date: "2019-10-24",
    note: "Tomáš Ralbovský o tom, ako rýchlo búrka vzniká a ako ďaleko od nej dokáže udrieť blesk.",
    href: "https://www.zdravie.sk/clanok/57654/lovec-burok-burka-dokaze-vzniknut-priamo-nad-nasou-hlavou-do-15-minut",
    image: "https://img.c.zdravie.sk/i/social/0/2019/10/3e140a4b022127550c24519b985b08da.jpg",
  },
  {
    kind: "clanok",
    title: "V honbe za ideálnym bleskom prešli stovky kilometrov",
    source: "MY Zvolen (SME)",
    note: "Lovci búrok zo stredného Slovenska, členovia združenia Severe Weather Slovakia.",
    href: "https://myzvolen.sme.sk/c/23500270/v-honbe-za-idealnym-bleskom-presli-stovky-kilometrov-uz-sme-v-burke-aj-uviazli-bola-to-hra-s-casom-tvrdia-lovci.html",
  },
  {
    kind: "clanok",
    title: "Nešťastnými náhodami k vzdelávaniu",
    source: "Školské noviny",
    note: "Rozhovor o vzniku SWS a o prednáškach o búrkach na základných školách.",
    href: "https://www.skolske.sk/clanok/52859/nestastnymi-nahodami-k-vzdelavaniu",
  },
  {
    kind: "prednaska",
    title: "Workshop o búrkach pre 1. stupeň",
    source: "ZŠ Záhorská Ves",
    date: "2020-03-02",
    note: "Ako sa správať počas búrky, ako ju spoznať podľa oblakov a ako sa chrániť pred bleskom.",
    href: "http://zszahorskaves.edupage4.org/news/?eqa=bmV3c2FyY2hpdmVmPTIwMjAtMDM%3D",
  },
];

const KINDS: Record<Kind, { label: string; Icon: typeof Tv }> = {
  tv: { label: "Video", Icon: Tv },
  clanok: { label: "Rozhovory a články", Icon: Newspaper },
  prednaska: { label: "Prednášky", Icon: GraduationCap },
};

function fmtDate(d?: string): string {
  if (!d) return "";
  if (/^\d{4}$/.test(d)) return d;
  return new Date(`${d}T12:00:00`).toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function Thumb({ item }: { item: Item }) {
  const [broken, setBroken] = useState(false);
  const { Icon } = KINDS[item.kind];
  if (!item.image || broken)
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/25 to-primary/5 text-primary">
        <Icon className="h-10 w-10" />
      </div>
    );
  return (
    <img
      src={item.image}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
    />
  );
}

function MediaPage() {
  const [filter, setFilter] = useState<Kind | "all">("all");
  const kinds = (Object.keys(KINDS) as Kind[]).filter((k) => ITEMS.some((i) => i.kind === k));
  const shown = ITEMS.filter((i) => filter === "all" || i.kind === filter);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-12">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Médiá</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Rozhovory, reportáže a prednášky, v ktorých vystupuje tím Severe Weather Slovakia. Chýba tu
        niečo? Napíšte nám na{" "}
        <a href="mailto:info@swsko.sk" className="text-primary hover:underline">
          info@swsko.sk
        </a>
        .
      </p>

      <div className="mt-5 flex flex-wrap gap-1.5" aria-label="Typ">
        {(["all", ...kinds] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={filter === k}
            onClick={() => setFilter(k)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              filter === k
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {k === "all" ? "Všetko" : KINDS[k].label}
          </button>
        ))}
      </div>

      <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((item) => {
          const { label, Icon } = KINDS[item.kind];
          return (
            <li key={item.href}>
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card/60 transition-colors hover:border-primary/50"
              >
                <div className="aspect-video overflow-hidden bg-muted">
                  <Thumb item={item} />
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <Icon className="h-3.5 w-3.5" />
                    <span className="truncate">
                      {label} · {item.source}
                    </span>
                  </div>
                  <h2 className="mt-1.5 font-semibold leading-snug group-hover:text-primary">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 flex-1 text-sm text-muted-foreground">{item.note}</p>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{fmtDate(item.date)}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </div>
                </div>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
