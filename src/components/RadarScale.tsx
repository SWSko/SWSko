/** Legenda rádiolokačnej odrazivosti (dBZ) pre radarovú mozaiku SHMÚ. */

type Band = {
  color: string;
  dbz: string;
  label: string;
  rate: string;
};

const BANDS: Band[] = [
  { color: "#9ad3f0", dbz: "5–15", label: "Veľmi slabé zrážky / mrholenie", rate: "< 0,5 mm/h" },
  { color: "#4aa8e0", dbz: "15–25", label: "Slabý dážď", rate: "0,5–2 mm/h" },
  { color: "#2f7fd1", dbz: "25–35", label: "Mierny dážď", rate: "2–7 mm/h" },
  { color: "#3fbf5f", dbz: "35–45", label: "Výdatný dážď, slabšia prehánka", rate: "7–20 mm/h" },
  { color: "#f2d13c", dbz: "45–50", label: "Silná prehánka, začínajúca búrka", rate: "20–35 mm/h" },
  { color: "#f08a2c", dbz: "50–55", label: "Búrka, prívalový dážď", rate: "35–60 mm/h" },
  { color: "#e0392b", dbz: "55–60", label: "Silná búrka, možné krúpy", rate: "60–100 mm/h" },
  { color: "#b028c8", dbz: "nad 60", label: "Extrémne jadro, krúpy a nárazy vetra", rate: "> 100 mm/h" },
];

export default function RadarScale({ className = "" }: { className?: string }) {
  return (
    <section
      className={`rounded-xl border border-border bg-card/40 p-4 ${className}`}
      aria-label="Legenda rádiolokačnej odrazivosti"
    >
      <h2 className="text-sm font-semibold">Stupnica odrazivosti (dBZ)</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Radar nemeria dážď priamo — vysiela mikrovlnný signál a zaznamenáva, koľko energie sa
        odrazí od kvapiek, snehových vločiek či krúp. Táto veličina sa nazýva rádiolokačná
        odrazivosť a udáva sa v decibeloch Z (dBZ). Čím vyššia hodnota, tým väčšie a početnejšie
        častice v oblaku — teda spravidla intenzívnejšie zrážky.
      </p>

      <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full">
        {BANDS.map((b) => (
          <div key={b.dbz} className="flex-1" style={{ backgroundColor: b.color }} />
        ))}
      </div>

      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {BANDS.map((b) => (
          <li key={b.dbz} className="flex items-start gap-2 text-xs">
            <span
              className="mt-0.5 h-3 w-3 shrink-0 rounded-sm ring-1 ring-black/20"
              style={{ backgroundColor: b.color }}
              aria-hidden
            />
            <span>
              <span className="font-medium">{b.dbz} dBZ</span>{" "}
              <span className="text-muted-foreground">
                ({b.rate}) — {b.label}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-xs text-muted-foreground">
        Prepočet na mm/h je orientačný (vzťah Z–R). V zime radar podhodnocuje sneženie, naopak
        krúpy alebo topiace sa vločky (tzv. jasný pás) môžu odrazivosť nadhodnotiť. Slabé echá pri
        okrajoch dosahu radaru a odrazy od terénu sú odfiltrované, preto sa v horských oblastiach
        môžu zrážky zobraziť neúplne.
      </p>
    </section>
  );
}
