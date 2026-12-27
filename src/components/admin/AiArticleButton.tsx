import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2Icon, SparklesIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { generateAiArticle, type AiArticleResult } from "@/lib/ai-article.functions";
import { articleOpenMeteoUrl, collectArticleInput } from "@/lib/ai-article-data";

/** Vygeneruje koncept vyhliadky z modelov a otvorí ho v editore (ten doplní výškové mapy). */
export function AiArticleButton() {
  const generate = useServerFn(generateAiArticle);
  const navigate = useNavigate();
  const [step, setStep] = useState<string | null>(null);

  async function run() {
    setStep("Sťahujem modely…");
    try {
      const now = new Date();
      const res = await fetch(articleOpenMeteoUrl(now), { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error("Dáta pre Priemer SWS sa nepodarilo načítať. Skús to o chvíľu.");
      const input = await collectArticleInput(now, await res.json());
      setStep("AI píše článok…");
      const reply = (await generate({ data: { input } })) as Response;
      const result = (await reply.json()) as AiArticleResult;
      if (!result.ok) throw new Error(result.error);
      await navigate({ to: "/admin/articles/$slug", params: { slug: result.slug } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Článok sa nepodarilo vytvoriť.");
      setStep(null);
    }
  }

  return (
    <Button variant="outline" onClick={run} disabled={!!step} aria-live="polite">
      {step ? (
        <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
      ) : (
        <SparklesIcon className="mr-2 h-4 w-4" />
      )}
      {step ?? "Vygenerovať vyhliadku (AI)"}
    </Button>
  );
}
