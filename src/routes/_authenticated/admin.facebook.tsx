import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Loader2, Send, AlertCircle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  getFbAutoEnabledFn,
  setFbAutoEnabledFn,
  publishReportsFn,
} from "@/lib/facebook.functions";

export const Route = createFileRoute("/_authenticated/admin/facebook")({
  component: AdminFacebook,
  head: () => ({
    meta: [
      { title: "Facebook | Administrácia SWS" },
      {
        name: "description",
        content: "Zapnutie alebo vypnutie automatického uverejňovania príspevkov na Facebook.",
      },
    ],
  }),
});

function AdminFacebook() {
  const load = useServerFn(getFbAutoEnabledFn);
  const save = useServerFn(setFbAutoEnabledFn);
  const publish = useServerFn(publishReportsFn);
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [lastResult, setLastResult] = useState<
    | { type: "success"; message: string }
    | { type: "info"; message: string }
    | { type: "error"; message: string }
    | null
  >(null);

  const { data, isLoading } = useQuery({
    queryKey: ["fb-auto-enabled"],
    queryFn: () => load(),
  });

  async function toggle(enabled: boolean, interval?: number) {
    setSaving(true);
    try {
      await save({ data: { enabled, interval: (interval ?? data?.interval ?? 30) as 30 } });
      await qc.invalidateQueries({ queryKey: ["fb-auto-enabled"] });
      toast.success(
        enabled ? "Automatické uverejňovanie je zapnuté." : "Automatické uverejňovanie je vypnuté.",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nepodarilo sa uložiť nastavenie.");
    } finally {
      setSaving(false);
    }
  }

  async function publishNow() {
    setPublishing(true);
    setLastResult(null);
    try {
      const res = await publish();
      if (res.ok) {
        setLastResult({
          type: "success",
          message: `Príspevok bol zverejnený. Hlásené okresy: ${res.okresy ?? 0}, búrky: ${res.reports ?? 0}, vietor: ${res.windOkresy ?? 0}.`,
        });
        toast.success("Príspevok bol zverejnený.");
      } else {
        setLastResult({
          type: "info",
          message: res.reason ?? res.error ?? "Príspevok nebol zverejnený.",
        });
        toast.error(res.error ?? res.reason ?? "Príspevok nebol zverejnený.");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Nepodarilo sa zverejniť príspevok.";
      setLastResult({ type: "error", message });
      toast.error(message);
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Facebook</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Riadenie automatických príspevkov (hodinová situácia, denné maximá, nočné minimá).
      </p>

      <div className="mt-6 rounded-xl border border-border/60 bg-card/50 p-5">
        {isLoading ? (
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        ) : (
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor="fb-auto" className="text-base font-semibold">
                Automatické uverejňovanie
              </Label>
              <p className="mt-1 text-sm text-muted-foreground">
                {data?.enabled
                  ? "Zapnuté — príspevky odchádzajú podľa plánu."
                  : "Vypnuté — automatické príspevky sa nezverejňujú."}
              </p>
            </div>
            <Switch
              id="fb-auto"
              checked={!!data?.enabled}
              disabled={saving}
              onCheckedChange={(v) => void toggle(v)}
            />
          </div>
        )}
        {data?.enabled && (
          <div className="mt-5 border-t border-border/60 pt-4">
            <Label className="text-sm font-semibold">Interval uverejňovania</Label>
            <p className="mt-1 text-sm text-muted-foreground">
              Ako často sa má automaticky zverejňovať hodinový príspevok.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[30, 60, 120, 180, 360].map((m) => (
                <Button
                  key={m}
                  type="button"
                  size="sm"
                  variant={(data?.interval ?? 30) === m ? "default" : "outline"}
                  disabled={saving}
                  onClick={() => void toggle(true, m)}
                >
                  {m < 60 ? `${m} min` : `${m / 60} h`}
                </Button>
              ))}
            </div>
          </div>
        )}

        {lastResult && (
          <Alert
            variant={lastResult.type === "error" ? "destructive" : "default"}
            className="mt-5"
          >
            {lastResult.type === "success" ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            <AlertDescription>{lastResult.message}</AlertDescription>
          </Alert>
        )}
      </div>

      <div className="mt-4 rounded-xl border border-border/60 bg-card/50 p-5">
        <div className="text-base font-semibold">Ručné zverejnenie</div>
        <p className="mt-1 text-sm text-muted-foreground">
          Okamžite odošle aktuálny príspevok (radar, hlásenia, prípadne blesky) bez ohľadu na
          prepínač. Príspevok sa zverejní len pri aspoň 5 hlásených javoch.
        </p>
        <Button className="mt-3" onClick={() => void publishNow()} disabled={publishing}>
          {publishing ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Send className="mr-2 h-4 w-4" />
          )}
          Zverejniť teraz
        </Button>

        {lastResult && (
          <Alert
            variant={lastResult.type === "error" ? "destructive" : "default"}
            className="mt-4"
          >
            {lastResult.type === "success" ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            <AlertDescription>{lastResult.message}</AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  );
}
