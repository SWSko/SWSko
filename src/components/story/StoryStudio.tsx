import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeftIcon,
  CloudLightningIcon,
  CloudRainIcon,
  CopyIcon,
  Loader2Icon,
  ThermometerIcon,
  TrashIcon,
  WindIcon,
} from "lucide-react";
import { toast } from "sonner";
import { StoryDownloads } from "@/components/story/StoryDownloads";
import { StoryHeader } from "@/components/story/StoryHeader";
import { StoryPlayer } from "@/components/story/StoryPlayer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { bratislavaInput, parseBratislavaInput } from "@/lib/precip-range";
import { loadStory } from "@/lib/story-load";
import {
  deleteStory,
  getStoryForEdit,
  getStoryHour,
  getStoryRadarFiles,
  listAllStories,
  saveStory,
} from "@/lib/weather-stories.functions";
import {
  STORY_KINDS,
  STORY_LABEL,
  STORY_SLOT,
  storyPeriod,
  storyRangeError,
  storyTime,
  type StoryData,
  type StoryKind,
  type StoryMoment,
} from "@/lib/weather-story";

const ICON = {
  wind: WindIcon,
  storm: CloudLightningIcon,
  rain: CloudRainIcon,
  temp: ThermometerIcon,
} satisfies Record<StoryKind, unknown>;
const HOUR = 3_600_000;
/** SHMÚ zverejňuje merania s odstupom niekoľkých minút. */
const DELAY = 10 * 60_000;
const newest = () => Math.floor((Date.now() - DELAY) / STORY_SLOT) * STORY_SLOT;
const input = (ms: number) => bratislavaInput(new Date(ms).toISOString());
const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

type Draft = {
  id?: string;
  slug?: string;
  status: "draft" | "published";
  title: string;
  lead: string;
  data: StoryData;
};

export function StoryStudio() {
  const qc = useQueryClient();
  const hour = useServerFn(getStoryHour);
  const radarFiles = useServerFn(getStoryRadarFiles);
  const listAll = useServerFn(listAllStories);
  const open = useServerFn(getStoryForEdit);
  const save = useServerFn(saveStory);
  const remove = useServerFn(deleteStory);

  const [kind, setKind] = useState<StoryKind>("wind");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [flash, setFlash] = useState(true);
  const [busy, setBusy] = useState<"load" | "save" | "publish" | "open" | null>(null);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const abort = useRef<AbortController | null>(null);
  const result = useRef<HTMLDivElement>(null);
  const list = useQuery({ queryKey: ["weather-stories-admin"], queryFn: () => listAll() });

  const preset = (hours: number) => {
    const end = newest();
    setFrom(input(end - hours * HOUR));
    setTo(input(end));
  };
  const day = (back: number) => {
    const date = input(Date.now() - back * 24 * HOUR).slice(0, 10);
    const next = input(Date.parse(`${date}T12:00:00Z`) + 24 * HOUR).slice(0, 10);
    const end = Date.parse(parseBratislavaInput(`${next}T00:00`) ?? "");
    setFrom(`${date}T00:00`);
    setTo(input(Math.min(newest(), end)));
  };
  useEffect(() => {
    preset(6);
    return () => abort.current?.abort();
  }, []);

  const generate = async () => {
    setError("");
    const start = parseBratislavaInput(from);
    const end = parseBratislavaInput(to);
    const invalid =
      start && end ? storyRangeError(kind, { from: start, to: end }) : "Zadaj platný dátum a čas.";
    if (!start || !end || invalid) return setError(invalid ?? "");
    const controller = new AbortController();
    abort.current = controller;
    setBusy("load");
    try {
      const story = await loadStory({
        kind,
        from: start,
        to: end,
        signal: controller.signal,
        onProgress: setProgress,
        hour: (s, strikes) => hour({ data: { start: s, strikes } }),
        radarFiles: (f, t) => radarFiles({ data: { from: f, to: t } }),
      });
      setDraft({ status: "draft", title: story.title, lead: story.lead, data: story.data });
      if (story.gaps)
        setError(
          `Pozor, merania sú neúplné: časť súborov SHMÚ sa nenačítala (hodín: ${story.gaps} z obdobia). Skutočné hodnoty môžu byť vyššie. Pred zverejnením príbeh priprav znova.`,
        );
      if (story.missing)
        toast.warning(
          `Chýba ${story.missing} z ${story.data.times.length} radarových snímok, v týchto časoch bude mapa bez radaru.`,
        );
      requestAnimationFrame(() => result.current?.scrollIntoView({ behavior: "smooth" }));
    } catch (e) {
      if (!controller.signal.aborted) setError(message(e, "Príbeh sa nepodarilo pripraviť."));
    } finally {
      setBusy(null);
      setProgress("");
    }
  };

  const store = async (status: "draft" | "published") => {
    if (!draft) return;
    setBusy(status === "published" ? "publish" : "save");
    try {
      let image_url: string | null = null;
      if (status === "published") {
        // náhľad pre zoznam a pre zdieľaný odkaz
        const { renderStoryImage } = await import("@/lib/weather-story-share");
        const blob = await renderStoryImage(draft, "fb", "image/jpeg");
        const bucket = supabase.storage.from("forecast-images");
        const path = `pribehy/${crypto.randomUUID()}.jpg`;
        const up = await bucket.upload(path, blob, { contentType: "image/jpeg" });
        if (up.error) throw new Error("Náhľadový obrázok sa nepodarilo nahrať.");
        const signed = await bucket.createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
        if (signed.error) throw new Error("Náhľadový obrázok sa nepodarilo nahrať.");
        image_url = signed.data.signedUrl;
      }
      const row = await save({
        data: {
          id: draft.id,
          title: draft.title,
          lead: draft.lead,
          status,
          image_url,
          flash: status === "published" && flash,
          data: draft.data,
        },
      });
      setDraft({ ...draft, id: row.id, slug: row.slug, status });
      toast.success(status === "published" ? "Príbeh je na webe." : "Koncept je uložený.");
      void qc.invalidateQueries({ queryKey: ["weather-stories-admin"] });
      void qc.invalidateQueries({ queryKey: ["weather-stories"] });
    } catch (e) {
      toast.error(message(e, "Príbeh sa nepodarilo uložiť."));
    } finally {
      setBusy(null);
    }
  };

  const edit = async (id: string) => {
    setBusy("open");
    try {
      const s = await open({ data: { id } });
      setKind(s.kind);
      setDraft({
        id: s.id,
        slug: s.slug,
        status: s.status,
        title: s.title,
        lead: s.lead,
        data: s.data,
      });
      requestAnimationFrame(() => result.current?.scrollIntoView({ behavior: "smooth" }));
    } catch (e) {
      toast.error(message(e, "Príbeh sa nepodarilo otvoriť."));
    } finally {
      setBusy(null);
    }
  };
  const drop = async (id: string, title: string) => {
    if (!window.confirm(`Natrvalo zmazať príbeh „${title}“? Zmizne aj z webu.`)) return;
    try {
      await remove({ data: { id } });
      if (draft?.id === id) setDraft(null);
      toast.success("Príbeh je zmazaný.");
      void qc.invalidateQueries({ queryKey: ["weather-stories-admin"] });
      void qc.invalidateQueries({ queryKey: ["weather-stories"] });
    } catch (e) {
      toast.error(message(e, "Príbeh sa nepodarilo zmazať."));
    }
  };
  const setMoment = (i: number, patch: Partial<StoryMoment>) =>
    setDraft(
      (d) =>
        d && {
          ...d,
          data: {
            ...d.data,
            moments: d.data.moments.map((m, k) => (k === i ? { ...m, ...patch } : m)),
          },
        },
    );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <Link
        to="/admin"
        search={{ tab: "obrazky" }}
        className="inline-flex min-h-10 items-center gap-1.5 text-sm text-primary hover:underline"
      >
        <ArrowLeftIcon className="h-4 w-4" aria-hidden /> Administrácia
      </Link>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Príbeh počasia</h1>
      <p className="mt-1 max-w-[65ch] text-muted-foreground">
        Vyber jav a čas. Z meraní vznikne stránka na web, obrázky aj videá na Facebook a Instagram.
      </p>

      <section className="mt-6 rounded-xl border border-border/60 bg-card/50 p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Jav">
          {STORY_KINDS.map((k) => {
            const Icon = ICON[k];
            return (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
                className={`flex min-h-12 items-center justify-center gap-2 rounded-lg border px-3 font-medium ${
                  kind === k
                    ? "border-primary bg-primary/15 text-foreground"
                    : "border-border/60 text-muted-foreground hover:border-primary/50"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden /> {STORY_LABEL[k]}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {[6, 12, 24].map((h) => (
            <Button key={h} size="sm" variant="outline" onClick={() => preset(h)}>
              Posledných {h} h
            </Button>
          ))}
          <Button size="sm" variant="outline" onClick={() => day(0)}>
            Dnes
          </Button>
          <Button size="sm" variant="outline" onClick={() => day(1)}>
            Včera
          </Button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
          <div>
            <Label htmlFor="story-from">Od</Label>
            <Input
              id="story-from"
              type="datetime-local"
              step={600}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="story-to">Do</Label>
            <Input
              id="story-to"
              type="datetime-local"
              step={600}
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="mt-1"
            />
          </div>
          {busy === "load" ? (
            <Button variant="outline" onClick={() => abort.current?.abort()}>
              Zrušiť
            </Button>
          ) : (
            <Button onClick={() => void generate()} disabled={!!busy}>
              Pripraviť príbeh
            </Button>
          )}
        </div>
        <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">
          {busy === "load" ? (
            <span className="inline-flex items-center gap-2">
              <Loader2Icon className="h-4 w-4 animate-spin" aria-hidden /> {progress}
            </span>
          ) : kind === "storm" ? (
            "2 až 48 hodín. Blesky máme uložené len posledných 48 hodín."
          ) : (
            "2 až 48 hodín, najviac 30 dní dozadu."
          )}
        </p>
        {error && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {error}
          </p>
        )}
      </section>

      {draft && (
        <div ref={result} className="scroll-mt-28">
          <section className="mt-6 rounded-xl border border-border/60 bg-card/50 p-4 sm:p-5">
            <h2 className="text-lg font-semibold">Texty</h2>
            <div className="mt-3 grid gap-3">
              <div>
                <Label htmlFor="story-title">Nadpis</Label>
                <Input
                  id="story-title"
                  maxLength={80}
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="story-lead">Úvod</Label>
                <Textarea
                  id="story-lead"
                  maxLength={400}
                  rows={2}
                  value={draft.lead}
                  onChange={(e) => setDraft({ ...draft, lead: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>
            <h3 className="mt-5 text-sm font-medium">Udalosti na časovej osi</h3>
            <ul className="mt-2 grid gap-2">
              {draft.data.moments.map((m, i) => (
                <li
                  key={i}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[6.5rem_minmax(0,1fr)_minmax(0,1.4fr)_auto]"
                >
                  <span className="text-sm font-semibold tabular-nums text-muted-foreground max-sm:col-span-2">
                    {storyTime(draft.data, m.at)}
                  </span>
                  <Input
                    aria-label="Nadpis udalosti"
                    maxLength={80}
                    value={m.title}
                    onChange={(e) => setMoment(i, { title: e.target.value })}
                    className="max-sm:col-span-2"
                  />
                  <Input
                    aria-label="Text udalosti"
                    maxLength={200}
                    value={m.text}
                    onChange={(e) => setMoment(i, { text: e.target.value })}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Odstrániť udalosť ${m.title}`}
                    onClick={() =>
                      setDraft({
                        ...draft,
                        data: {
                          ...draft.data,
                          moments: draft.data.moments.filter((_, k) => k !== i),
                        },
                      })
                    }
                  >
                    <TrashIcon className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-6 rounded-xl border border-border/60 bg-card/50 p-4 sm:p-5">
            <h2 className="text-lg font-semibold">Zverejniť na webe</h2>
            <label className="mt-3 flex items-center gap-3 text-sm">
              <Switch checked={flash} onCheckedChange={setFlash} />
              Ukázať odkaz aj vo Flash news na úvode (12 hodín)
            </label>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button onClick={() => void store("published")} disabled={!!busy}>
                {busy === "publish" && <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />}
                {draft.status === "published" ? "Uložiť zmeny na webe" : "Zverejniť na webe"}
              </Button>
              <Button variant="outline" onClick={() => void store("draft")} disabled={!!busy}>
                {draft.status === "published" ? "Stiahnuť z webu" : "Uložiť koncept"}
              </Button>
              {draft.status === "published" && draft.slug && (
                <Link
                  to="/pribehy/$slug"
                  params={{ slug: draft.slug }}
                  target="_blank"
                  className="inline-flex min-h-10 items-center px-2 text-sm text-primary hover:underline"
                >
                  Otvoriť na webe
                </Link>
              )}
            </div>
          </section>

          <StoryDownloads story={draft} />
          <PostText draft={draft} />

          <section className="mt-6">
            <h2 className="text-sm font-medium text-muted-foreground">Náhľad stránky</h2>
            <div className="mt-2 rounded-xl border border-border/60 p-4 sm:p-6">
              <StoryHeader as="h2" title={draft.title} lead={draft.lead} data={draft.data} />
              <StoryPlayer
                key={`${draft.data.kind}-${draft.data.from}-${draft.data.to}`}
                data={draft.data}
              />
            </div>
          </section>
        </div>
      )}

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Uložené príbehy</h2>
        {list.data?.ready === false && (
          <p className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
            V databáze ešte chýba tabuľka príbehov (migrácia 0034). Obrázky a videá fungujú,
            ukladanie a zverejnenie až po jej spustení.
          </p>
        )}
        {list.error && <p className="mt-2 text-sm text-destructive">{list.error.message}</p>}
        {list.data?.ready && !list.data.stories.length && (
          <p className="mt-2 text-sm text-muted-foreground">Zatiaľ nie je uložený žiadny príbeh.</p>
        )}
        <ul className="mt-2 divide-y divide-border/60">
          {list.data?.stories.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
              <div className="min-w-0 flex-1 basis-64">
                <p className="font-medium">{s.title}</p>
                <p className="text-sm text-muted-foreground">
                  {s.status === "published" ? "Na webe" : "Koncept"}, {STORY_LABEL[s.kind]},{" "}
                  {storyPeriod({ from: s.from_at, to: s.to_at })}
                </p>
              </div>
              <Button size="sm" variant="outline" disabled={!!busy} onClick={() => void edit(s.id)}>
                Otvoriť
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Zmazať príbeh ${s.title}`}
                onClick={() => void drop(s.id, s.title)}
              >
                <TrashIcon className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Hotový text k príspevku na Facebook alebo Instagram. */
function PostText({ draft }: { draft: Draft }) {
  const text = [
    `${draft.title}, ${storyPeriod(draft.data)}`,
    draft.lead,
    draft.data.moments
      .map((m) => `${storyTime(draft.data, m.at)} ${m.title}: ${m.text}`)
      .join("\n"),
    `Prehraj si to na mape: https://swsko.sk/pribehy${draft.slug ? `/${draft.slug}` : ""}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return (
    <section className="mt-6 rounded-xl border border-border/60 bg-card/50 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Text k príspevku</h2>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            void navigator.clipboard.writeText(text).then(
              () => toast.success("Text je skopírovaný."),
              () => toast.error("Text sa nepodarilo skopírovať, označ ho ručne."),
            )
          }
        >
          <CopyIcon className="mr-2 h-4 w-4" aria-hidden /> Kopírovať
        </Button>
      </div>
      <p className="mt-3 whitespace-pre-line text-sm text-muted-foreground">{text}</p>
    </section>
  );
}
