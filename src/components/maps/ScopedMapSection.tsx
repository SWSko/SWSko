import { Suspense, type ReactNode } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import ScopeTabs from "@/components/maps/ScopeTabs";
import { useMapScope } from "@/hooks/useMapScope";

const RegionMap = lazyRetry(() => import("@/components/RegionMap"));

type Focus = "radar" | "blesky" | "vietor" | "hlasenia" | "teploty";

function Fallback() {
  return (
    <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

/** Mapa s voľbou oblasti — Slovensko používa vlastné zobrazenie, ostatné spoločnú mapu. */
export default function ScopedMapSection({
  focus,
  skView,
}: {
  focus: Focus;
  skView: ReactNode;
}) {
  const [scope, setScope] = useMapScope();
  return (
    <div className="space-y-3">
      <ScopeTabs value={scope} onChange={setScope} />
      {scope === "SK" ? (
        skView
      ) : (
        <div className="overflow-hidden rounded-xl border border-border">
          <ClientOnly fallback={<Fallback />}>
            <Suspense fallback={<Fallback />}>
              <RegionMap scope={scope} focus={focus} />
            </Suspense>
          </ClientOnly>
        </div>
      )}
    </div>
  );
}
