import { useQuery } from "@tanstack/react-query";
import { getOkresCompare, type CompareDay } from "@/lib/okres-compare.functions";
import { fmtC } from "@/lib/format-num";

const temp = (v: number | null | undefined) => (v == null ? "–" : fmtC(v));

/** Namerané počasie v okrese: dnes, včera a priemer posledných 30 dní. */
export default function OkresCompare({ okres }: { okres: string }) {
  const { data } = useQuery({
    queryKey: ["okres-compare", okres],
    queryFn: () => getOkresCompare({ data: { okres } }),
    staleTime: 5 * 60_000,
  });
  if (!data) return null;

  const columns: Array<{ label: string; day: Partial<CompareDay> | null }> = [
    { label: "Dnes zatiaľ", day: data.today },
    { label: "Včera", day: data.yesterday },
  ];
  // priemer len z teplôt; nárazy a zrážky sa ukladajú až od konca decembra 2026
  if (data.average.days >= 20) columns.push({ label: "Priemer 30 dní", day: data.average });
  const rows: Array<{ label: string; value: (d: Partial<CompareDay> | null) => string }> = [
    { label: "Najvyššia", value: (d) => temp(d?.max) },
    { label: "Najnižšia", value: (d) => temp(d?.min) },
    { label: "Náraz vetra", value: (d) => (d?.gust == null ? "–" : `${d.gust} km/h`) },
    {
      label: "Zrážky",
      value: (d) => (d?.rain == null ? "–" : `${d.rain.toFixed(1).replace(".", ",")} mm`),
    },
  ];

  return (
    <section className="mx-auto w-full max-w-5xl px-4 pb-10 sm:px-6">
      <h2 className="text-lg font-semibold">Namerané: dnes, včera a priemer</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Stanica {data.station}
        {data.km >= 1 ? `, asi ${data.km} km od stredu okresu` : ""}.
      </p>
      <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-card/60">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b border-border">
              <td className="px-3 py-2" />
              {columns.map((c) => (
                <th key={c.label} scope="col" className="px-2 py-2 font-medium sm:px-3">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-b border-border/60 last:border-0">
                <th scope="row" className="px-3 py-2 text-left font-medium">
                  {r.label}
                </th>
                {columns.map((c) => (
                  <td key={c.label} className="whitespace-nowrap px-2 py-2 sm:px-3">
                    {r.value(c.day)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
