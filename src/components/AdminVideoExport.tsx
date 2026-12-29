import { Suspense } from "react";
import { useIsStaff } from "@/hooks/useIsStaff";
import { lazyRetry } from "@/lib/lazy-retry";
import type { VideoKind } from "@/lib/map-video";

const MapVideoExport = lazyRetry(() => import("@/components/MapVideoExport"));

/** Výroba videa je len pre admina, ostatným sa jej kód vôbec nesťahuje. */
export default function AdminVideoExport({ kind }: { kind: VideoKind }) {
  const { isAdmin } = useIsStaff();
  if (!isAdmin) return null;
  return (
    <Suspense fallback={null}>
      <MapVideoExport kind={kind} />
    </Suspense>
  );
}
