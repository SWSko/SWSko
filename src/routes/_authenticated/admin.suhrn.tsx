import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { generateDailySummaryFn, getDailySummaryArticlesFn } from "@/lib/daily-summary.functions";
import {
  getFacebookStatus,
  publishToFacebook as publishToFacebookFn,
  testFacebookConnectionFn,
} from "@/lib/facebook.functions";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Loader2Icon,
  FacebookIcon,
  NewspaperIcon,
  ExternalLinkIcon,
} from "lucide-react";



export const Route = createFileRoute("/_authenticated/admin/suhrn")({
  component: DailySummaryAdmin,
  head: () => ({
    meta: [
      { title: "Denný súhrn | Administrácia | Severe Weather Slovakia" },
      { name: "description", content: "Manuálne generovanie a prehľad denných súhrnov počasia." },
    ],
  }),
});

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function DailySummaryAdmin() {
  const queryClient = useQueryClient();
  const generate = useServerFn(generateDailySummaryFn);
  const publishArticle = useServerFn(publishToFacebookFn);
  const testConnection = useServerFn(testFacebookConnectionFn);
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [publishToFacebook, setPublishToFacebook] = useState(true);
  const [result, setResult] = useState<{
    type: "success" | "info" | "error";
    message: string;
  } | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);

  const articlesQuery = useQuery({
    queryKey: ["daily-summary-articles"],
    queryFn: () => getDailySummaryArticlesFn(),
  });
  const fbStatusQuery = useQuery({
    queryKey: ["facebook-status"],
    queryFn: () => getFacebookStatus(),
  });

  async function handleGenerate() {
    setLoading(true);
    setResult(null);
    try {
      const res = await generate({ data: { dayOffset: 0, publishToFacebook } });
      if (res.created) {
        let message = `Súhrn pre ${res.day} bol vytvorený.`;
        if (res.fbPostId) message += " Zverejnený aj na Facebook.";
        else if (res.fbError) message += ` Facebook zdieľanie zlyhalo: ${res.fbError}`;
        setResult({ type: res.fbError && !res.fbPostId ? "error" : "success", message });
      } else {
        setResult({ type: "info", message: `Súhrn nebol vytvorený: ${res.reason}` });
      }
      await queryClient.invalidateQueries({ queryKey: ["daily-summary-articles"] });
    } catch (err) {
      setResult({
        type: "error",
        message: err instanceof Error ? err.message : "Neznáma chyba",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleTestConnection() {
    setTesting(true);
    setResult(null);
    try {
      const res = await testConnection();
      if (res.ok) {
        setResult({
          type: "success",
          message: `Prepojenie funguje — stránka „${res.pageName}“ (ID ${res.pageId}).`,
        });
      } else {
        setResult({ type: "error", message: res.error });
      }
    } catch (err) {
      setResult({
        type: "error",
        message: err instanceof Error ? err.message : "Neznáma chyba",
      });
    } finally {
      setTesting(false);
    }
  }

  async function handleGenerateUnused() {
    setLoading(true);
    setResult(null);
    try {
      const res = await generate({ data: { dayOffset: 0, publishToFacebook } });
      if (res.created) {
        let message = `Súhrn pre ${res.day} bol vytvorený.`;
        if (res.fbPostId) message += " Zverejnený aj na Facebook.";
        else if (res.fbError) message += ` Facebook zdieľanie zlyhalo: ${res.fbError}`;
        setResult({ type: res.fbError && !res.fbPostId ? "error" : "success", message });
      } else {
        setResult({ type: "info", message: `Súhrn nebol vytvorený: ${res.reason}` });
      }
      await queryClient.invalidateQueries({ queryKey: ["daily-summary-articles"] });
    } catch (err) {
      setResult({
        type: "error",
        message: err instanceof Error ? err.message : "Neznáma chyba",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handlePublishArticle(article: {
    id: string;
    title: string;
    slug: string;
    perex: string | null;
  }) {
    setPublishingId(article.id);
    setResult(null);
    try {
      const res = await publishArticle({
        data: {
          articleId: article.id,
          slug: article.slug,
          title: article.title,
          message: article.perex ?? article.title,
        },
      });
      if (res.ok) {
        setResult({
          type: "success",
          message: `Príspevok bol zverejnený na Facebook (ID: ${res.postId}).`,
        });
      } else {
        setResult({ type: "error", message: `Facebook zdieľanie zlyhalo: ${res.error}` });
      }
      await queryClient.invalidateQueries({ queryKey: ["daily-summary-articles"] });
    } catch (err) {
      setResult({
        type: "error",
        message: err instanceof Error ? err.message : "Neznáma chyba",
      });
    } finally {
      setPublishingId(null);
    }
  }


  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Denný súhrn počasia</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Automaticky sa generuje každý večer o 21:10. Tu ho môžeš vygenerovať aj ručne.
      </p>

      <div className="mt-6 rounded-xl border border-border/60 bg-card/50 p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <NewspaperIcon className="h-5 w-5 text-primary" />
            <div>
              <div className="font-semibold">Vygenerovať súhrn pre dnešok</div>
              <div className="text-sm text-muted-foreground">
                {fbStatusQuery.data?.configured
                  ? `Facebook stránka je prepojená (Page ID ${fbStatusQuery.data.pageId}).`
                  : "Facebook zatiaľ nie je prepojený — súhrn sa vytvorí, ale nezverejní sa na FB."}
              </div>

            </div>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <FacebookIcon className="h-4 w-4 text-blue-500" />
              <span>Zverejniť na Facebook</span>
              <Switch
                checked={publishToFacebook}
                onCheckedChange={setPublishToFacebook}
                disabled={
                  loading || !fbStatusQuery.data?.configured || fbStatusQuery.isLoading
                }
              />
            </label>
            <Button onClick={handleGenerate} disabled={loading}>
              {loading && <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />}
              Vygenerovať
            </Button>

          </div>
        </div>

        {result && (
          <div
            className={`mt-4 rounded-lg px-4 py-3 text-sm ${
              result.type === "success"
                ? "bg-green-500/10 text-green-400"
                : result.type === "error"
                  ? "bg-destructive/10 text-destructive"
                  : "bg-primary/10 text-primary"
            }`}
          >
            {result.message}
          </div>
        )}

        {fbStatusQuery.data && !fbStatusQuery.data.configured && (
          <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            <p className="font-medium">Ako prepojiť Facebook</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-amber-200/80">
              <li>
                Otvor{" "}
                <a
                  href="https://developers.facebook.com/tools/explorer/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  Graph API Explorer
                </a>{" "}
                a vyber svoju aplikáciu (alebo vytvor novú).
              </li>
              <li>V pravom paneli klikni na <strong>Meta Business &rarr; Page Access Token</strong> a vyber stránku <strong>Severe Weather Slovakia</strong>.</li>
              <li>Zkopíruj vygenerovaný token a ID stránky (napr. <code>123456789012345</code>).</li>
              <li>
                Vlož ich ako secrets <code>FB_PAGE_ID</code> a <code>FB_PAGE_ACCESS_TOKEN</code> a znova publikuj aplikáciu.
              </li>
            </ol>
          </div>
        )}
      </div>


      <h2 className="mt-8 text-lg font-semibold">Posledné súhrny</h2>
      <div className="mt-3 divide-y divide-border/60 rounded-xl border border-border/60 bg-card/50">
        {articlesQuery.isLoading && (
          <div className="flex items-center justify-center py-8">
            <Loader2Icon className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        )}
        {!articlesQuery.isLoading && (articlesQuery.data ?? []).length === 0 && (
          <div className="px-4 py-6 text-sm text-muted-foreground">
            Zatiaľ nie sú žiadne vygenerované súhrny.
          </div>
        )}
        {(articlesQuery.data ?? []).map((a) => (
          <div key={a.id} className="flex items-center justify-between px-4 py-3">
            <div>
              <div className="font-medium">{a.title}</div>
              <div className="text-xs text-muted-foreground">
                {formatDate(a.published_at)} · {a.fb_post_id ? "Zverejnené na Facebook" : "Bez FB"}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!a.fb_post_id && fbStatusQuery.data?.configured && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    handlePublishArticle({
                      id: a.id,
                      title: a.title,
                      slug: a.slug,
                      perex: a.perex,
                    })
                  }
                  disabled={publishingId === a.id}
                >
                  {publishingId === a.id && (
                    <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  <FacebookIcon className="mr-1 h-4 w-4 text-blue-500" />
                  Zdieľať
                </Button>
              )}
              <Link
                to="/aktuality/$slug"
                params={{ slug: a.slug }}
                className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
              >
                <ExternalLinkIcon className="h-4 w-4" />
                Zobraziť
              </Link>
            </div>

          </div>
        ))}
      </div>
    </div>
  );
}
