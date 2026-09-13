import { useEffect, useState } from "react";
import { useT } from "@/i18n";
import { Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { incrementContentView } from "@/lib/views.functions";


type Props = {
  type: "article" | "encyclopedia" | "forecast" | "page";
  id: string;
  className?: string;
};

export function usePageView(type: Props["type"], id: string) {
  const [views, setViews] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const key = `sws-view:${type}:${id}`;
    const seen = typeof sessionStorage !== "undefined" && sessionStorage.getItem(key) === "1";

    async function run() {
      if (seen) {
        const { data } = await supabase
          .from("content_views")
          .select("views")
          .eq("content_type", type)
          .eq("content_id", id)
          .maybeSingle();
        if (!cancelled) setViews(Number(data?.views ?? 0));
        return;
      }
      const { data, error } = await supabase.rpc("increment_content_view", {
        _type: type,
        _id: id,
      });
      if (!cancelled && !error) {
        sessionStorage.setItem(key, "1");
        setViews(Number(data ?? 0));
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [type, id]);

  return views;
}

export function ViewCounter({ type, id, className }: Props) {
  const views = usePageView(type, id);

  if (views === null) return null;

  const t = useT();
  const label = t(
    `component.viewCounter.${views === 1 ? "one" : views < 5 ? "few" : "many"}`
  );

  return (
    <p className={`inline-flex items-center gap-1.5 text-xs text-muted-foreground ${className ?? ""}`}>
      <Eye className="h-3.5 w-3.5" />
      {views} {label}
    </p>
  );
}
