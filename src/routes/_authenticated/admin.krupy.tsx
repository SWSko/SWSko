import { createFileRoute, ClientOnly, Link } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { FeatureCollection } from "geojson";
import {
  ArrowLeftIcon,
  DownloadIcon,
  ImageDownIcon,
  Loader2Icon,
  PlusIcon,
  TrashIcon,
} from "lucide-react";
import { toast } from "sonner";
import { HailForm } from "@/components/admin/HailForm";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deleteHailReports, listHailReports } from "@/lib/hail.functions";
import {
  fmtHail,
  HAIL_CLASSES,
  hailClass,
  hailCount,
  hailWhen,
  topHail,
  type HailReport,
} from "@/lib/hail";
import { slugify } from "@/lib/supabase-helpers";

const HailMap = lazy(() => import("@/components/admin/HailMap"));

export const Route = createFileRoute("/_authenticated/admin/krupy")({
  component: HailPage,
  head: () => ({
    meta: [
      { title: "Mapa krúp | Administrácia" },
      { name: "description", content: "Mapa okresov s veľkosťou nahlásených krúp." },
      { name: "robots", content: "noindex" },
    ],
  }),
});

const errorText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

function HailPage() {
  const qc = useQueryClient();
  const load = useServerFn(listHailReports);
  const remove = useServerFn(deleteHailReports);
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState<HailReport | null>(null);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);
  const [busy, setBusy] = useState<"image" | "delete" | "photo" | null>(null);

  const { data, error, isLoading } = useQuery({
    queryKey: ["hail-reports"],
    queryFn: () => load(),
    // odkazy na fotky platia obmedzene, preto ich občas obnovíme
    staleTime: 60_000,
    refetchInterval: 60 * 60_000,
  });
  const { data: geo } = useQuery({
    queryKey: ["sk-districts-geo"],
    queryFn: async () =>
      (await (await fetch("/data/sk-districts.geojson")).json()) as FeatureCollection,
    staleTime: Infinity,
  });
  const list = data ?? [];
  const refresh = () => qc.invalidateQueries({ queryKey: ["hail-reports"] });

  async function run(kind: "image" | "delete" | "photo", work: () => Promise<void>) {
    setBusy(kind);
    try {
      await work();
    } catch (e) {
      toast.error(errorText(e, "Nepodarilo sa to. Skús znova."));
    } finally {
      setBusy(null);
    }
  }

  const makeImage = () =>
    run("image", async () => {
      const { renderHailImage } = await import("@/lib/hail-image");
      setPreview(await renderHailImage(geo!, list));
    });

  const deleteReports = (items: HailReport[], question: string) => {
    if (!confirm(question)) return;
    void run("delete", async () => {
      await remove({ data: { ids: items.map((r) => r.id) } });
      setSelected(null);
      await refresh();
      toast.success(items.length === 1 ? "Hlásenie je vymazané." : "Hlásenia sú vymazané.");
    });
  };

  const downloadPhoto = (r: HailReport) =>
    run("photo", async () => {
      const res = await fetch(r.photoUrl!);
      if (!res.ok) throw new Error("Fotku sa nepodarilo stiahnuť. Obnov stránku a skús znova.");
      const { downloadBlob } = await import("@/lib/social-image");
      downloadBlob(
        await res.blob(),
        `krupy-${slugify(r.place)}-${String(r.size_cm).replace(".", "-")}cm.jpg`,
      );
    });

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <Link
        to="/admin"
        search={{ tab: "nastroje" }}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Administrácia
      </Link>
      <h1 className="mt-3 text-2xl font-bold tracking-tight">Mapa krúp</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Hlásenia ostanú na mape, kým ich nevymažeš. Klikni na fotku pre podrobnosti.
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        <Button onClick={() => setAdding(true)}>
          <PlusIcon className="mr-2 h-4 w-4" />
          Pridať hlásenie krúp
        </Button>
        <Button
          variant="outline"
          disabled={!list.length || !geo || busy !== null}
          onClick={() => void makeImage()}
        >
          {busy === "image" ? (
            <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <ImageDownIcon className="mr-2 h-4 w-4" />
          )}
          Stiahnuť mapu
        </Button>
        <Button
          variant="outline"
          disabled={!list.length || busy !== null}
          onClick={() =>
            deleteReports(
              list,
              `Naozaj vymazať všetky krúpy z mapy (${hailCount(list.length)}) aj s fotkami? Nedá sa to vrátiť.`,
            )
          }
        >
          <TrashIcon className="mr-2 h-4 w-4" />
          Vymazať všetko
        </Button>
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {errorText(error, "Hlásenia krúp sa nepodarilo načítať.")}
        </p>
      )}

      <div className="mt-4">
        {geo && !isLoading ? (
          <ClientOnly>
            <Suspense fallback={<MapLoading />}>
              <HailMap geo={geo} list={list} onSelect={setSelected} />
            </Suspense>
          </ClientOnly>
        ) : (
          <MapLoading />
        )}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {HAIL_CLASSES.map((c) => (
          <li key={c.label} className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full" style={{ background: c.color }} />
            {c.label}
          </li>
        ))}
      </ul>

      <h2 className="mt-8 text-lg font-semibold">Najväčšie nahlásené krúpy</h2>
      {list.length ? (
        <ol className="mt-3 grid gap-3 sm:grid-cols-3">
          {topHail(list).map((r) => (
            <li key={r.id} className="rounded-xl border border-border/60 bg-card/50 p-4">
              <div className="flex items-center gap-2 text-2xl font-bold">
                <span
                  aria-hidden
                  className="h-3.5 w-3.5 rounded-full"
                  style={{ background: hailClass(r.size_cm).color }}
                />
                {fmtHail(r.size_cm)}
              </div>
              <div className="mt-1 font-medium">{r.place}</div>
              <div className="text-sm text-muted-foreground">
                {[r.okres ? `okres ${r.okres}` : "", hailWhen(r)].filter(Boolean).join(" · ")}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">Zatiaľ žiadne hlásenia.</p>
      )}

      <HailForm open={adding} onOpenChange={setAdding} onSaved={refresh} />

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {selected.place}, {fmtHail(selected.size_cm)}
                </DialogTitle>
                <DialogDescription>
                  {[
                    selected.okres ? `okres ${selected.okres}` : "",
                    hailWhen(selected),
                    selected.author ? `autor: ${selected.author}` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </DialogDescription>
              </DialogHeader>
              {selected.photoUrl && (
                <img
                  src={selected.photoUrl}
                  alt={`Krúpy, ${selected.place}`}
                  className="max-h-[60dvh] w-full rounded-lg object-contain"
                />
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  variant="outline"
                  disabled={busy !== null}
                  onClick={() =>
                    deleteReports(
                      [selected],
                      `Naozaj vymazať hlásenie ${selected.place}, ${fmtHail(selected.size_cm)}? Nedá sa to vrátiť.`,
                    )
                  }
                >
                  <TrashIcon className="mr-2 h-4 w-4" />
                  Vymazať
                </Button>
                {selected.photoUrl && (
                  <Button disabled={busy !== null} onClick={() => void downloadPhoto(selected)}>
                    <DownloadIcon className="mr-2 h-4 w-4" />
                    Stiahnuť fotku
                  </Button>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Mapa krúp</DialogTitle>
            <DialogDescription>Vyber formát na stiahnutie.</DialogDescription>
          </DialogHeader>
          {preview && (
            <img
              src={preview.dataUrl}
              alt="Náhľad mapy krúp"
              className="w-full rounded-lg border border-border"
            />
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <SocialDownloadButtons preview={preview} filename="sws-mapa-krup.png" />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MapLoading() {
  return (
    <div className="flex aspect-square items-center justify-center rounded-xl border border-border sm:aspect-[2/1]">
      <Loader2Icon className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
}
