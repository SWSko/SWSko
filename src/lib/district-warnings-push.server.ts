import type { PushKind } from "@/lib/push-targeting.server";
import {
  JAVS,
  JAV_ORDER,
  levelLabels,
  type DistrictWarnings,
  type WarningJav,
} from "@/lib/district-warnings";

/**
 * Push pri zverejnení Upozornení SWS: len pre okresy, ktoré v tomto uložení pribudli
 * alebo im stúpol stupeň
 * (alebo pre všetky, ak mapa predtým nebola zverejnená). Používa existujúce prepínače
 * v profile – búrky, vietor, dážď (pre dážď, sneh, mrznúci dážď a poľadovicu) – takže netreba nový stĺpec.
 */
const KIND: Record<WarningJav, PushKind> = {
  burky: "storm",
  vietor: "wind",
  dazd: "nowcast",
  sneh: "nowcast",
  mrznuci_dazd: "nowcast",
  poladovica: "nowcast",
};

/**
 * Okresy, pre ktoré sa má pri uložení poslať push: nové okresy a okresy so
 * zvýšeným stupňom. Tichými hodinami prejde len horná tretina stupňov javu
 * (búrky: vysoká pravdepodobnosť; dážď so 7 stupňami: od 5. stupňa).
 */
export function warningPushPlan(
  prev: DistrictWarnings | null,
  next: DistrictWarnings,
  jav: WarningJav,
) {
  const layer = next.layers[jav];
  if (!next.published || !layer) return null;
  const before = prev?.published ? (prev.layers[jav]?.districts ?? {}) : {};
  const added = Object.keys(layer.districts).filter(
    (o) => !(o in before) || layer.districts[o]! > before[o]!,
  );
  if (!added.length) return null;
  const labels = levelLabels(jav, layer);
  const top = Math.max(...added.map((o) => layer.districts[o]!));
  return { added, top, labels, severe: labels.length > 1 && top > (labels.length * 2) / 3 };
}

export async function pushNewDistrictWarnings(
  prev: DistrictWarnings | null,
  next: DistrictWarnings,
) {
  if (!next.published) return { sent: 0 };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { selectSubscribers } = await import("@/lib/push-targeting.server");
  const { sendPushToAll } = await import("@/lib/notifications.server");

  let sent = 0;
  for (const jav of JAV_ORDER) {
    const plan = warningPushPlan(prev, next, jav);
    if (!plan) continue;
    const { added, top, severe, labels } = plan;

    // Odberatelia zo všetkých nových okresov (vrátane susedov), každý len raz.
    const subs = new Map<string, Awaited<ReturnType<typeof selectSubscribers>>[number]>();
    for (const okres of added) {
      for (const s of await selectSubscribers(supabaseAdmin, KIND[jav], okres, {
        country: "SK",
        severe,
        areaWarning: true,
      })) {
        subs.set(s.endpoint, s);
      }
    }
    if (!subs.size) continue;

    const where =
      added.length <= 3
        ? added.join(", ")
        : `${added.slice(0, 3).join(", ")} a ďalšie (${added.length})`;
    const result = await sendPushToAll(
      [...subs.values()],
      {
        title: `Upozornenie SWS: ${JAVS[jav].label}`,
        body: `${labels[top - 1] ?? ""} · ${where}`,
        url: "/",
      },
      { urgency: "high", ttl: 6 * 3600, area: where },
    );
    sent += result.sent;
    if (result.removed.length)
      await supabaseAdmin.from("push_subscriptions").delete().in("id", result.removed);
  }
  return { sent };
}
