import { createFileRoute, useParams, useRouter, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  getWarningById,
  saveWarning,
} from "@/lib/warnings.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2Icon, SaveIcon, ArrowLeftIcon } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/vystrahy/$id")({
  component: AdminWarningEditPage,
  head: () => ({
    meta: [
      { title: "Upraviť výstrahu | Severe Weather Slovakia" },
      { name: "description", content: "Administrácia výstrahy počasia." },
    ],
  }),
});

const PHENOMENA = [
  { value: "thunderstorm", label: "Búrky" },
  { value: "wind", label: "Vietor" },
  { value: "rain", label: "Dážď" },
  { value: "snow", label: "Sneženie" },
  { value: "ice", label: "Poľadovica" },
  { value: "fog", label: "Hmla" },
  { value: "heat", label: "Horúčavy" },
  { value: "cold", label: "Mráz" },
  { value: "flood", label: "Povodne" },
  { value: "other", label: "Iné" },
] as const;

const LEVELS = [
  { value: "yellow", label: "Žltá (1. stupeň)" },
  { value: "orange", label: "Oranžová (2. stupeň)" },
  { value: "red", label: "Červená (3. stupeň)" },
] as const;

type Phenomenon = (typeof PHENOMENA)[number]["value"];
type Level = (typeof LEVELS)[number]["value"];

type FormState = {
  id?: string;
  title: string;
  description: string;
  phenomenon: Phenomenon;
  level: Level;
  regions: string;
  valid_from: string;
  valid_to: string;
};

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function AdminWarningEditPage() {
  const { id } = useParams({ from: "/_authenticated/admin/vystrahy/$id" });
  const router = useRouter();
  const isNew = id === "nova";

  const fetchOne = useServerFn(getWarningById);
  const save = useServerFn(saveWarning);

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const now = new Date();
  const plus12 = new Date(now.getTime() + 12 * 3600 * 1000);

  const [form, setForm] = useState<FormState>({
    title: "",
    description: "",
    phenomenon: "thunderstorm",
    level: "yellow",
    regions: "",
    valid_from: toLocalInput(now.toISOString()),
    valid_to: toLocalInput(plus12.toISOString()),
  });

  useEffect(() => {
    if (isNew) return;
    fetchOne({ data: { id } })
      .then((row) => {
        if (row) {
          setForm({
            id: row.id,
            title: row.title,
            description: row.description,
            phenomenon: row.phenomenon as Phenomenon,
            level: row.level as Level,
            regions: (row.regions ?? []).join(", "),
            valid_from: toLocalInput(row.valid_from),
            valid_to: toLocalInput(row.valid_to),
          });
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id, isNew, fetchOne]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await save({
        data: {
          id: form.id,
          title: form.title,
          description: form.description,
          phenomenon: form.phenomenon,
          level: form.level,
          regions: form.regions
            .split(",")
            .map((r) => r.trim())
            .filter(Boolean),
          valid_from: new Date(form.valid_from).toISOString(),
          valid_to: new Date(form.valid_to).toISOString(),
        },
      });
      await router.navigate({ to: "/admin/vystrahy" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chyba pri ukladaní.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <Button variant="ghost" asChild className="mb-6 text-muted-foreground hover:text-foreground">
          <Link to="/admin/vystrahy" className="inline-flex items-center gap-2">
            <ArrowLeftIcon className="h-4 w-4" />
            Späť na výstrahy
          </Link>
        </Button>

        <Card className="border-border bg-surface">
          <CardHeader>
            <CardTitle className="text-2xl text-foreground">
              {isNew ? "Nová výstraha" : "Upraviť výstrahu"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Loader2Icon className="h-8 w-8 animate-spin text-accent" />
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="title">Nadpis</Label>
                  <Input
                    id="title"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                    className="bg-background"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Popis</Label>
                  <Textarea
                    id="description"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    required
                    rows={6}
                    className="bg-background"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="phenomenon">Jav</Label>
                    <select
                      id="phenomenon"
                      value={form.phenomenon}
                      onChange={(e) => setForm({ ...form, phenomenon: e.target.value as Phenomenon })}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    >
                      {PHENOMENA.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="level">Stupeň</Label>
                    <select
                      id="level"
                      value={form.level}
                      onChange={(e) => setForm({ ...form, level: e.target.value as Level })}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    >
                      {LEVELS.map((l) => (
                        <option key={l.value} value={l.value}>
                          {l.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="regions">Regióny (oddelené čiarkou)</Label>
                  <Input
                    id="regions"
                    value={form.regions}
                    onChange={(e) => setForm({ ...form, regions: e.target.value })}
                    placeholder="napr. Bratislavský, Trnavský, Nitriansky"
                    className="bg-background"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="valid_from">Platí od</Label>
                    <Input
                      id="valid_from"
                      type="datetime-local"
                      value={form.valid_from}
                      onChange={(e) => setForm({ ...form, valid_from: e.target.value })}
                      required
                      className="bg-background"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="valid_to">Platí do</Label>
                    <Input
                      id="valid_to"
                      type="datetime-local"
                      value={form.valid_to}
                      onChange={(e) => setForm({ ...form, valid_to: e.target.value })}
                      required
                      className="bg-background"
                    />
                  </div>
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button type="submit" disabled={saving}>
                  {saving ? <Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> : <SaveIcon className="mr-2 h-4 w-4" />}
                  Uložiť výstrahu
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}