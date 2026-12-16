import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2Icon, SmartphoneIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/i18n";
import { listPushDevices, removePushDevice } from "@/lib/notifications.functions";
import {
  enablePushNotifications,
  getCurrentPushSubscription,
  pushSupported,
  savePushSubscription,
} from "@/lib/push-subscribe";

export const PUSH_DEVICES_KEY = ["push-devices"] as const;

function formatWhen(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleString("sk-SK", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Zoznam zariadení, na ktoré účtu chodia upozornenia, s možnosťou odobrať
 * staré. Zariadenie sa k účtu pripája len výslovne tlačidlom.
 */
export function PushDevices() {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const fetchDevices = useServerFn(listPushDevices);
  const removeDevice = useServerFn(removePushDevice);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: PUSH_DEVICES_KEY,
    queryFn: async () => {
      const sub = await getCurrentPushSubscription();
      const devices = await fetchDevices({ data: sub ? { endpoint: sub.endpoint } : {} });
      return { devices, supported: pushSupported(), hasBrowserSub: !!sub };
    },
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: PUSH_DEVICES_KEY });

  async function handleRemove(id: string, current: boolean) {
    if (busyId || !window.confirm(t("profile.devicesRemoveConfirm"))) return;
    setBusyId(id);
    try {
      await removeDevice({ data: { id } });
      // inak by sa odber tohto prehliadača pri ďalšej návšteve znova uložil
      if (current) {
        const sub = await getCurrentPushSubscription();
        await sub?.unsubscribe().catch(() => {});
      }
      toast.success(t("profile.devicesRemoved"));
      await refresh();
    } catch (err) {
      console.error(err);
      toast.error(t("profile.devicesRemoveError"));
    } finally {
      setBusyId(null);
    }
  }

  async function handleLink() {
    if (linking) return;
    setLinking(true);
    try {
      const sub = await getCurrentPushSubscription();
      if (sub) {
        await savePushSubscription(sub);
        toast.success(t("profile.devicesLinked"));
      } else {
        const state = await enablePushNotifications();
        if (state === "on") toast.success(t("profile.devicesLinked"));
        else
          toast.error(t(state === "denied" ? "profile.devicesDenied" : "profile.devicesLinkError"));
      }
      await refresh();
    } catch (err) {
      console.error(err);
      toast.error(t("profile.devicesLinkError"));
    } finally {
      setLinking(false);
    }
  }

  const devices = data?.devices ?? [];
  const thisLinked = devices.some((d) => d.current);

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground">{t("profile.devicesTitle")}</h3>
        <p className="text-xs text-muted-foreground">{t("profile.devicesHint")}</p>
      </div>

      {isLoading ? (
        <Loader2Icon className="h-4 w-4 animate-spin text-muted-foreground" />
      ) : isError ? (
        <p className="text-sm text-destructive">{t("profile.devicesLoadError")}</p>
      ) : (
        <>
          {data?.supported && !thisLinked && (
            <div className="space-y-2 rounded-md border border-border bg-background/40 p-3">
              <p className="text-sm text-foreground">
                {t(data.hasBrowserSub ? "profile.devicesNotLinked" : "profile.devicesNoBrowser")}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleLink()}
                disabled={linking}
              >
                {linking && <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />}
                {t(data.hasBrowserSub ? "profile.devicesLink" : "profile.devicesEnable")}
              </Button>
            </div>
          )}

          {devices.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("profile.devicesEmpty")}</p>
          ) : (
            <ul className="space-y-2">
              {devices.map((d) => {
                const failed =
                  !!d.lastErrorAt &&
                  (!d.lastSuccessAt || new Date(d.lastErrorAt) > new Date(d.lastSuccessAt));
                return (
                  <li
                    key={d.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 rounded-md border border-border bg-background/40 p-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-foreground">
                        <SmartphoneIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 break-words">{d.label}</span>
                        {d.current && (
                          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">
                            {t("profile.devicesThis")}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t("profile.devicesAdded")}: {formatWhen(d.createdAt)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t("profile.devicesLastSuccess")}:{" "}
                        {formatWhen(d.lastSuccessAt) ?? t("profile.devicesNever")}
                      </p>
                      {failed && (
                        <p className="text-xs text-destructive">
                          {t("profile.devicesLastError")}: {formatWhen(d.lastErrorAt)} —{" "}
                          {d.lastError}
                        </p>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="shrink-0"
                      onClick={() => void handleRemove(d.id, d.current)}
                      disabled={busyId !== null}
                    >
                      {busyId === d.id ? (
                        <Loader2Icon className="mr-1 h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2Icon className="mr-1 h-4 w-4" />
                      )}
                      {t("profile.devicesRemove")}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
