import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2Icon, SparklesIcon } from "lucide-react";
import { toast } from "sonner";
import { AiArticleForm } from "@/components/admin/AiArticleForm";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { generateAiArticle, type AiArticleResult } from "@/lib/ai-article.functions";
import { articleOpenMeteoUrl, collectArticleInput } from "@/lib/ai-article-data";
import {
  DEFAULT_ARTICLE_OPTIONS,
  estimateCost,
  type ArticleOptions,
} from "@/lib/ai-article-options";

/** Okno s voľbami článku; vygeneruje koncept a otvorí ho v editore (ten doplní výškové mapy). */
export function AiArticleButton() {
  const generate = useServerFn(generateAiArticle);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<ArticleOptions>(DEFAULT_ARTICLE_OPTIONS);
  const [step, setStep] = useState<string | null>(null);

  async function run() {
    setStep("Sťahujem modely…");
    try {
      const now = new Date();
      const res = await fetch(articleOpenMeteoUrl(now, options.days), {
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error("Dáta pre Priemer SWS sa nepodarilo načítať. Skús to o chvíľu.");
      const input = await collectArticleInput(now, await res.json(), options);
      setStep("AI píše článok…");
      const reply = (await generate({ data: { input, options } })) as Response;
      const result = (await reply.json()) as AiArticleResult;
      if (!result.ok) throw new Error(result.error);
      if (result.missing.length) toast.warning(`AI nedodala okresy: ${result.missing.join(", ")}.`);
      await navigate({ to: "/admin/articles/$slug", params: { slug: result.slug } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Článok sa nepodarilo vytvoriť.");
      setStep(null);
    }
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        {step ? (
          <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <SparklesIcon className="mr-2 h-4 w-4" />
        )}
        {step ?? "Vygenerovať článok (AI)"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[92dvh] flex-col gap-0 p-0 sm:max-w-xl">
          <DialogHeader className="border-b border-border p-5 pr-12 text-left">
            <DialogTitle>Nový článok z modelov</DialogTitle>
            <DialogDescription>
              Vznikne len koncept. Zverejníš ho až po kontrole v editore.
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            <fieldset disabled={!!step} className="min-w-0">
              <AiArticleForm value={options} onChange={setOptions} />
            </fieldset>
          </div>
          <DialogFooter className="flex-row items-center justify-between gap-3 border-t border-border p-4 sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Odhad ceny: asi {estimateCost(options).toFixed(1).replace(".", ",")} $
            </p>
            <Button onClick={run} disabled={!!step} aria-live="polite">
              {step && <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />}
              {step ?? "Vygenerovať"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
