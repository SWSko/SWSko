import { createFileRoute } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import ForecastComposer from "@/components/ForecastComposer";

export const Route = createFileRoute("/_authenticated/admin/tvorba-predpovede")({
  component: AdminForecastComposer,
  head: () => ({
    meta: [
      { title: "Tvorba predpovede | Administrácia SWS" },
      {
        name: "description",
        content:
          "Ručné zadanie predpovede a export brandovanej grafiky s mapou Slovenska pre Facebook a Instagram.",
      },
    ],
  }),
});

function AdminForecastComposer() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Tvorba predpovede</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Zadaj text, teploty, vietor a ikony počasia. Náhľad sa prekresľuje automaticky.
      </p>
      <div className="mt-6">
        <ClientOnly fallback={<div className="h-72 rounded-xl border border-border/60" />}>
          <ForecastComposer />
        </ClientOnly>
      </div>
    </div>
  );
}
