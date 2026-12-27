import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2Icon, TrashIcon, RadioIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import {
  listAllFlashNews,
  saveFlashNews,
  deleteFlashNews,
  type FlashCountry,
} from "@/lib/flash-news.functions";
import { publishNotification } from "@/lib/notifications.functions";
import { notifyWithToast } from "@/lib/push-result-toast";

export const Route = createFileRoute("/_authenticated/admin/flash")({
  component: AdminFlashPage,
  head: () => ({
    meta: [
      { title: "Flash news | Severe Weather Slovakia" },
      { name: "description", content: "Správa krátkych aktuálnych správ na hlavnej stránke." },
    ],
  }),
});

const COUNTRIES: { value: FlashCountry; label: string }[] = [
  { value: "SK", label: "🇸🇰 Slovensko" },
  { value: "CZ", label: "🇨🇿 Česko" },
  { value: "AT", label: "🇦🇹 Rakúsko" },
  { value: "PL", label: "🇵🇱 Poľsko" },
  { value: "HU", label: "🇭🇺 Maďarsko" },
  { value: "ALL", label: "🌍 Všetky krajiny" },
];
const COUNTRY_LABEL = Object.fromEntries(COUNTRIES.map((c) => [c.value, c.label]));

const SEVERITIES = [
  { value: "info", label: "Info" },
  { value: "warning", label: "Upozornenie" },
  { value: "danger", label: "Nebezpečenstvo" },
] as const;

function AdminFlashPage() {
  const fetchAll = useServerFn(listAllFlashNews);
  const save = useServerFn(saveFlashNews);
  const remove = useServerFn(deleteFlashNews);
  const notify = useServerFn(publishNotification);

  const [message, setMessage] = useState("");
  const [severity, setSeverity] = useState<"info" | "warning" | "danger">("info");
  const [hours, setHours] = useState("6");
  const [country, setCountry] = useState<FlashCountry>("SK");
  const [saving, setSaving] = useState(false);
  const [sendNotification, setSendNotification] = useState(true);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-flash-news"],
    queryFn: () => fetchAll(),
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || message.trim().length < 3) return;
    setSaving(true);
    try {
      const h = Number(hours);
      await save({
        data: {
          message,
          severity,
          is_active: true,
          country,
          expires_at: h > 0 ? new Date(Date.now() + h * 3600_000).toISOString() : null,
        },
      });
      if (sendNotification) {
        await notifyWithToast(() =>
          notify({
            data: {
              type: "flash",
              severe: severity === "danger",
              title: "Flash news",
              body: message.slice(0, 200),
              url: country === "SK" || country === "ALL" ? "/" : `/${country.toLowerCase()}`,
              ...(country === "ALL" ? {} : { country }),
            },
          }),
        );
      }
      setMessage("");
      await refetch();
      toast.success("Flash news pridaná");
    } catch {
      toast.error("Správu sa nepodarilo uložiť");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(id: string, current: boolean, msg: string, sev: string) {
    await save({
      data: {
        id,
        message: msg,
        severity: sev as "info" | "warning" | "danger",
        is_active: !current,
      },
    });
    await refetch();
  }

  async function handleDelete(id: string) {
    if (!confirm("Naozaj zmazať túto správu?")) return;
    await remove({ data: { id } });
    await refetch();
  }

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center gap-2">
          <RadioIcon className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold text-foreground">Flash news</h1>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mb-10 space-y-3 rounded-xl border border-border bg-card p-5"
        >
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={300}
            rows={3}
            placeholder="Napr. Hlásené búrky v okolí Hlohovca a Piešťan"
          />
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={sendNotification}
              onChange={(e) => setSendNotification(e.target.checked)}
              className="h-4 w-4 rounded border-input accent-primary"
            />
            Odoslať upozornenie používateľom
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value as FlashCountry)}
              aria-label="Krajina"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              {COUNTRIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as "info" | "warning" | "danger")}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              {SEVERITIES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <select
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="1">Platí 1 hodinu</option>
              <option value="3">Platí 3 hodiny</option>
              <option value="6">Platí 6 hodín</option>
              <option value="24">Platí 24 hodín</option>
              <option value="0">Bez obmedzenia</option>
            </select>
            <Button type="submit" disabled={saving || message.trim().length < 3}>
              {saving && <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />}
              Pridať správu
            </Button>
          </div>
        </form>

        {isLoading ? (
          <Loader2Icon className="h-8 w-8 animate-spin text-primary" />
        ) : (
          <div className="space-y-3">
            {data?.map((n) => (
              <Card key={n.id} className="border-border bg-card">
                <CardContent className="flex items-start justify-between gap-4 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground">{n.message}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {new Date(n.published_at).toLocaleString("sk-SK", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}{" "}
                      • {COUNTRY_LABEL[n.country] ?? n.country} • {n.severity} • {n.source} •{" "}
                      {n.is_active ? "aktívna" : "skrytá"}
                      {n.expires_at
                        ? ` • do ${new Date(n.expires_at).toLocaleString("sk-SK", { dateStyle: "short", timeStyle: "short" })}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleActive(n.id, n.is_active, n.message, n.severity)}
                    >
                      {n.is_active ? "Skryť" : "Zobraziť"}
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => handleDelete(n.id)}>
                      <TrashIcon className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
            {data && data.length === 0 && (
              <p className="text-sm text-muted-foreground">Zatiaľ žiadne správy.</p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
