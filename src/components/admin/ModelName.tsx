import { MEAN_MODEL, modelLabel } from "@/lib/forecast-eval";
import { shortLabel } from "@/components/admin/forecast-eval-bits";

/** Názov modelu; „Priemer SWS“ má fialový podklad, aby bol v každom rebríčku hneď vidieť. */
export default function ModelName({ id, short = false }: { id: string; short?: boolean }) {
  const label = short ? shortLabel(id) : modelLabel(id);
  if (id !== MEAN_MODEL) return <>{label}</>;
  return (
    <span className="inline-block whitespace-nowrap rounded-md bg-[color-mix(in_oklab,var(--eval-mean)_22%,transparent)] px-1.5 font-semibold text-foreground">
      {label}
    </span>
  );
}
