import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  FROST_PUSH_DEFAULTS,
  FROST_PUSH_KEY,
  parseFrostPushSettings,
  type FrostPushSettings,
} from "@/lib/frost-push-settings";

export const Route = createFileRoute("/_authenticated/admin/mraz")({
  component: AdminFrostPush,
  head: () => ({
    meta: [{ title: "Upozornenia na mráz | Administrácia SWS" }],
  }),
});

function AdminFrostPush() {
  const [cfg, setCfg] = useState<FrostPushSettings>(FROST_PUSH_DEFAULTS);
  const [threshold, setThreshold] = useState(String(FROST_PUSH_DEFAULTS.threshold));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void supabase
      .from("site_settings")
      .select("value")
      .eq("key", FROST_PUSH_KEY)
      .maybeSingle()
      .then(({ data }) => {
        const parsed = parseFrostPushSettings(data?.value);
        setCfg(parsed);
        setThreshold(String(parsed.threshold).replace(".", ","));
        setLoading(false);
      });
  }, []);

  const save = async () => {
    const t = Number(threshold.replace(",", "."));
    if (!Number.isFinite(t) || t < -10 || t > 10) {
      toast.error("Prah musí byť číslo od −10 do 10 °C.");
      return;
    }
    setSaving(true);
    const value = { enabled: cfg.enabled, threshold: Math.round(t * 10) / 10 };
    const { error } = await supabase
      .from("site_settings")
      .upsert({ key: FROST_PUSH_KEY, value, updated_at: new Date().toISOString() });
    setSaving(false);
    if (error) toast.error(`Uloženie zlyhalo: ${error.message}`);
    else {
      setCfg(value);
      toast.success("Nastavenie uložené.");
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Upozornenia na mráz</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Push „Pozor, klesá teplota a hrozí mráz“ chodí len používateľom, ktorí si ho zapli v
        profile, pre ich domovský okres a okresy obľúbených miest. Rozhoduje prízemná teplota
        (5 cm nad zemou) na staniciach SHMÚ: musí klesnúť na prah alebo pod neho a za poslednú
        hodinu klesať. Na okres odíde najviac jedno upozornenie za 12 hodín.
      </p>

      <div className="mt-6 space-y-6 rounded-xl border border-border/60 bg-card/50 p-5">
        <div className="flex items-center justify-between gap-4">
          <Label htmlFor="frost-enabled" className="text-base">
            Posielať upozornenia
          </Label>
          <Switch
            id="frost-enabled"
            checked={cfg.enabled}
            disabled={loading}
            onCheckedChange={(v) => setCfg((c) => ({ ...c, enabled: v }))}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="frost-threshold">Prah prízemnej teploty (°C)</Label>
          <Input
            id="frost-threshold"
            inputMode="decimal"
            className="max-w-32"
            value={threshold}
            disabled={loading}
            onChange={(e) => setThreshold(e.target.value)}
          />
        </div>
        <Button onClick={save} disabled={loading || saving}>
          {saving ? "Ukladám…" : "Uložiť"}
        </Button>
      </div>
    </div>
  );
}
