import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MapPinIcon } from "lucide-react";
import { RichContent } from "@/components/RichContent";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { replaceSlots } from "@/lib/ai-article";
import { splitRegions, type ArticleSection } from "@/lib/article-regions";

const ALL = "slovensko";
const STORE_KEY = "sws-article-region";

function Sections({ list }: { list: ArticleSection[] }) {
  return (
    <>
      {list.map((s, i) => (
        <section key={i}>
          {s.heading && (
            <h2 className="mb-3 mt-8 text-xl font-semibold text-foreground">{s.heading}</h2>
          )}
          <RichContent content={s.content} />
        </section>
      ))}
    </>
  );
}

/**
 * Text článku. Ak je rozdelený na oblasti (nadpisy „### Západ“ …), hore je prepínač
 * (nad úvodným obrázkom, aby bol na mobile hneď po ruke) a voľba sa zapamätá; na oblasť sa dá odkázať aj adresou (#zapad).
 */
export function ArticleBody({ content, cover }: { content: string; cover?: ReactNode }) {
  // nedoplnené miesta pre mapy čitateľ nesmie vidieť
  const clean = useMemo(() => replaceSlots(content, () => ""), [content]);
  const parts = useMemo(() => splitRegions(clean), [clean]);
  const [region, setRegion] = useState<string>(ALL);

  useEffect(() => {
    if (!parts) return;
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(STORE_KEY);
    } catch {
      // úložisko môže byť zakázané
    }
    const wanted = [window.location.hash.slice(1), stored].find((id) =>
      parts.regions.some((r) => r.id === id),
    );
    if (wanted) setRegion(wanted);
  }, [parts]);

  if (!parts)
    return (
      <>
        {cover}
        <RichContent content={clean} />
      </>
    );

  function choose(id: string) {
    setRegion(id);
    try {
      localStorage.setItem(STORE_KEY, id);
    } catch {
      // bez zapamätania
    }
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}${id === ALL ? "" : `#${id}`}`,
    );
  }

  const trigger =
    "min-h-10 rounded-full border border-border bg-card px-4 text-sm data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground";
  return (
    <>
      <Tabs value={region} onValueChange={choose}>
        <p className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground">
          <MapPinIcon className="h-4 w-4 text-accent" aria-hidden />
          Vyber si svoju oblasť
        </p>
        <TabsList
          aria-label="Oblasť Slovenska"
          className="mb-6 flex h-auto flex-wrap justify-start gap-2 bg-transparent p-0"
        >
          <TabsTrigger value={ALL} className={trigger}>
            Celé Slovensko
          </TabsTrigger>
          {parts.regions.map((r) => (
            <TabsTrigger key={r.id} value={r.id} className={trigger}>
              {r.name}
            </TabsTrigger>
          ))}
        </TabsList>
        {/* skryté oblasti ostávajú v stránke, aby ich našli aj vyhľadávače */}
        <TabsContent value={ALL} forceMount className="data-[state=inactive]:hidden">
          {cover}
          <Sections list={parts.before} />
        </TabsContent>
        {parts.regions.map((r) => (
          <TabsContent key={r.id} value={r.id} forceMount className="data-[state=inactive]:hidden">
            <h2 className="text-xl font-semibold text-foreground">{r.name}</h2>
            <p className="mb-4 text-sm text-muted-foreground">{r.area}</p>
            <RichContent content={r.content} />
          </TabsContent>
        ))}
      </Tabs>
      <Sections list={parts.after} />
    </>
  );
}
