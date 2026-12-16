import { useCallback, useEffect, useState } from "react";
import { useT } from "@/i18n";
import { useServerFn } from "@tanstack/react-start";
import { listCategories, saveCategory } from "@/lib/categories.functions";
import { slugify } from "@/lib/supabase-helpers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2Icon, PlusIcon } from "lucide-react";

type Props = {
  value: string;
  onChange: (id: string) => void;
  type: "article" | "encyclopedia";
};

export function CategoryPicker({ value, onChange, type }: Props) {
  const t = useT();
  const fetchCategories = useServerFn(listCategories);
  const create = useServerFn(saveCategory);

  const [categories, setCategories] = useState<{ id: string; name: string; type: string }[]>([]);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const cats = await fetchCategories();
    setCategories(cats.filter((c) => c.type === type || c.type === "both"));
  }, [fetchCategories, type]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate() {
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const created = (await create({
        data: { name: name.trim(), slug: slugify(name), type },
      })) as { id: string } | null;
      await load();
      if (created?.id) onChange(created.id);
      setName("");
      setAdding(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("component.categoryPicker.createError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Label htmlFor="category_id">{t("component.categoryPicker.label")}</Label>
      <div className="flex gap-2">
        <select
          id="category_id"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="">{t("component.categoryPicker.none")}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <Button type="button" variant="outline" onClick={() => setAdding((v) => !v)}>
          <PlusIcon className="h-4 w-4" />
        </Button>
      </div>
      {adding && (
        <div className="flex gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("component.categoryPicker.namePlaceholder")}
            className="bg-background"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleCreate();
              }
            }}
          />
          <Button type="button" onClick={handleCreate} disabled={busy}>
            {busy ? (
              <Loader2Icon className="h-4 w-4 animate-spin" />
            ) : (
              t("component.categoryPicker.create")
            )}
          </Button>
        </div>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
