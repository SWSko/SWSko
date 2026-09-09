import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import CrossSectionPanel from "@/components/CrossSectionPanel";
import LevelMap, { type LevelCountry, type LevelProduct } from "@/components/LevelMap";

export const Route = createFileRoute("/_authenticated/admin/vertikalny-rez")({
  component: VerticalPage,
  head: () => ({
    meta: [
      { title: "Vertikálny rez odrazivosťou | Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Výškový profil zrážok a mapy výšky vrcholu ozveny pre administrátorov SWS.",
      },
    ],
  }),
});

function VerticalPage() {
  const [country, setCountry] = useState<LevelCountry>("SK");
  const [product, setProduct] = useState<LevelProduct>("etop");

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Vertikálny rez odrazivosťou</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Výškový pohľad na zrážky – profil pozdĺž zvolenej čiary a mapy výškových produktov.
      </p>

      <section className="mt-6 rounded-2xl border border-border/60 bg-card/40 p-4">
        <h2 className="mb-3 text-lg font-semibold">Profil pozdĺž čiary</h2>
        <ClientOnly fallback={<div className="h-64 animate-pulse rounded-xl bg-muted/40" />}>
          <CrossSectionPanel />
        </ClientOnly>
      </section>

      <section className="mt-6 rounded-2xl border border-border/60 bg-card/40 p-4">
        <h2 className="mb-3 text-lg font-semibold">Výškové mapy</h2>
        <div className="mb-3 flex flex-wrap gap-2">
          {(["SK", "CZ"] as const).map((c) => (
            <Button
              key={c}
              size="sm"
              variant={country === c ? "default" : "secondary"}
              onClick={() => setCountry(c)}
            >
              {c === "SK" ? "Slovensko" : "Česko"}
            </Button>
          ))}
          <span className="mx-1 hidden w-px bg-border sm:block" />
          {(
            [
              ["etop", "Výška vrcholu ozveny"],
              ["cappi", "Odrazivosť v 2 km"],
            ] as const
          ).map(([p, label]) => (
            <Button
              key={p}
              size="sm"
              variant={product === p ? "default" : "secondary"}
              onClick={() => setProduct(p)}
            >
              {label}
            </Button>
          ))}
        </div>
        <ClientOnly fallback={<div className="h-64 animate-pulse rounded-xl bg-muted/40" />}>
          <LevelMap country={country} product={product} />
        </ClientOnly>
      </section>
    </div>
  );
}
