import { logError } from "@/lib/log-error";
import { useEffect, useRef, useState } from "react";
import { useT, useLanguage, HTML_LANG } from "@/i18n";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BellIcon, BellRingIcon, BellOffIcon, Loader2Icon, TrashIcon } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import {
  listNotifications,
  getPushPublicKey,
  subscribePush,
  unsubscribePush,
  deleteNotification,
  linkPushSubscription,
  unlinkPushSubscription,
  type NotificationItem,
} from "@/lib/notifications.functions";
import { savePushSubscription } from "@/lib/push-subscribe";
import { useIsStaff } from "@/hooks/useIsStaff";
import { supabase } from "@/integrations/supabase/client";

const READ_KEY = "sws-notifications-read-at";
const HIDDEN_KEY = "sws-notifications-hidden";

const TYPE_LABEL_KEYS: Record<string, any> = {
  forecast: "component.notificationBell.type.forecast",
  flash: "component.notificationBell.type.flash",
  article: "component.notificationBell.type.article",
  storm: "component.notificationBell.type.storm",
  wind: "component.notificationBell.type.wind",
};

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export function NotificationBell() {
  const t = useT();
  const { lang } = useLanguage();
  const formatTime = (iso: string) => {
    const d = new Date(iso);
    const diff = Date.now() - d.getTime();
    const mins = Math.round(diff / 60000);
    if (mins < 1) return t("component.notificationBell.timeNow");
    if (mins < 60) return t("component.notificationBell.timeMinsAgo", { mins });
    const hours = Math.round(mins / 60);
    if (hours < 24) return t("component.notificationBell.timeHoursAgo", { hours });
    return d.toLocaleDateString(HTML_LANG[lang], { day: "numeric", month: "numeric" });
  };
  const fetchList = useServerFn(listNotifications);
  const fetchKey = useServerFn(getPushPublicKey);
  const subscribe = useServerFn(subscribePush);
  const unsubscribe = useServerFn(unsubscribePush);
  const remove = useServerFn(deleteNotification);
  const linkPush = useServerFn(linkPushSubscription);
  const unlinkPush = useServerFn(unlinkPushSubscription);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { isStaff } = useIsStaff();

  const [open, setOpen] = useState(false);
  const [readAt, setReadAt] = useState<number>(0);
  const [pushState, setPushState] = useState<"unsupported" | "off" | "on" | "busy">("unsupported");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Odber zapnutý pred prihlásením priradíme k účtu, aby platili voľby z profilu
    // (inak by zariadenie dostávalo upozornenia ako anonymný odberateľ).
    const withSubscription = (fn: (endpoint: string) => Promise<unknown>) => {
      if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
      navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => (sub ? fn(sub.endpoint) : null))
        .catch(logError("NotificationBell"));
    };
    // odber prehliadača znovu uložíme (obnoví ho, ak ho server medzičasom zmazal) a priradíme účtu
    const SYNC_KEY = "sws-push-synced";
    const linkExisting = (userId: string) => {
      if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
      // raz za reláciu prehliadača pre daného používateľa (iný účet = znova)
      if (sessionStorage.getItem(SYNC_KEY) === userId) return;
      navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => (sub ? savePushSubscription(sub) : null))
        .then(() => sessionStorage.setItem(SYNC_KEY, userId))
        .catch(logError("NotificationBell"));
    };
    supabase.auth.getSession().then(({ data }) => {
      setSignedIn(!!data.session);
      if (data.session) linkExisting(data.session.user.id);
    });
    const { data } = supabase.auth.onAuthStateChange((e, session) => {
      setSignedIn(!!session);
      if (session && e === "SIGNED_IN") linkExisting(session.user.id);
      // odhlásené zariadenie už upozornenia účtu nedostáva
      if (e === "SIGNED_OUT") {
        sessionStorage.removeItem(SYNC_KEY);
        withSubscription((endpoint) => unlinkPush({ data: { endpoint } }));
      }
    });
    return () => data.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { data } = useQuery<NotificationItem[]>({
    queryKey: ["notifications"],
    queryFn: () => fetchList(),
    // odhláseným používateľom sa načíta raz, bez pravidelného dopytovania servera
    refetchInterval: signedIn ? 5 * 60 * 1000 : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    const stored = Number(localStorage.getItem(READ_KEY) ?? 0);
    setReadAt(stored);
    try {
      const raw = localStorage.getItem(HIDDEN_KEY);
      if (raw) setHidden(JSON.parse(raw) as string[]);
    } catch {
      setHidden([]);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPushState("unsupported");
      return;
    }
    let cancelled = false;
    navigator.serviceWorker
      .register("/push-sw.js")
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (!cancelled) setPushState(sub ? "on" : "off");
      })
      .catch(() => {
        if (!cancelled) setPushState("unsupported");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const items = (data ?? []).filter((n) => !hidden.includes(n.id));
  const unread = items.filter((n) => new Date(n.created_at).getTime() > readAt).length;

  function togglePanel() {
    const next = !open;
    setOpen(next);
    if (next) {
      const now = Date.now();
      localStorage.setItem(READ_KEY, String(now));
      setReadAt(now);
    }
  }

  async function handleTogglePush() {
    if (pushState === "busy" || pushState === "unsupported") return;
    // upozornenia sú len pre registrovaných – neprihlásený ide na prihlásenie
    if (!signedIn && pushState !== "on") {
      setOpen(false);
      void navigate({ to: "/auth" });
      return;
    }
    setPushState("busy");
    try {
      const reg = await navigator.serviceWorker.register("/push-sw.js");
      const existing = await reg.pushManager.getSubscription();

      if (existing) {
        await unsubscribe({ data: { endpoint: existing.endpoint } });
        await existing.unsubscribe();
        setPushState("off");
        toast.success(t("component.notificationBell.pushOffToast"));
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushState("off");
        toast.error(t("component.notificationBell.permissionDenied"));
        return;
      }

      const { key } = await fetchKey();
      if (!key) throw new Error("missing key");

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key),
      });
      const json = sub.toJSON() as { keys?: { p256dh?: string; auth?: string } };
      await subscribe({
        data: {
          endpoint: sub.endpoint,
          p256dh: json.keys?.p256dh ?? "",
          auth: json.keys?.auth ?? "",
        },
      });
      // ak je používateľ prihlásený, odber sa spáruje s jeho nastaveniami
      await linkPush({ data: { endpoint: sub.endpoint } }).catch(() => {});
      setPushState("on");
      toast.success(t("component.notificationBell.pushOnToast"));
    } catch (err) {
      console.error(err);
      setPushState("off");
      toast.error(t("component.notificationBell.pushEnableError"));
    }
  }

  async function handleDelete(id: string) {
    if (!isStaff) {
      const next = [...hidden, id];
      setHidden(next);
      localStorage.setItem(HIDDEN_KEY, JSON.stringify(next.slice(-200)));
      return;
    }
    setDeletingId(id);
    try {
      await remove({ data: { id } });
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success(t("component.notificationBell.deleteSuccess"));
    } catch (err) {
      console.error(err);
      toast.error(t("component.notificationBell.deleteError"));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={togglePanel}
        aria-label={t("component.notificationBell.aria")}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
      >
        <BellIcon className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed left-2 right-2 top-16 z-50 max-h-[75vh] overflow-hidden rounded-xl border border-border bg-card shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80">
          <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
            <span className="text-sm font-semibold text-foreground">
              {t("component.notificationBell.title")}
            </span>
            <button
              type="button"
              onClick={handleTogglePush}
              disabled={pushState === "unsupported" || pushState === "busy"}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-primary transition-colors hover:bg-accent/40 disabled:opacity-50"
            >
              {pushState === "busy" ? (
                <Loader2Icon className="h-3.5 w-3.5 animate-spin" />
              ) : pushState === "on" ? (
                <BellOffIcon className="h-3.5 w-3.5" />
              ) : (
                <BellRingIcon className="h-3.5 w-3.5" />
              )}
              {pushState === "on"
                ? t("component.notificationBell.pushOff")
                : signedIn
                  ? t("component.notificationBell.pushOn")
                  : t("component.notificationBell.pushLogin")}
            </button>
          </div>

          {pushState === "unsupported" && (
            <p className="border-b border-border/60 px-4 py-2 text-xs text-muted-foreground">
              {t("component.notificationBell.unsupported")}
            </p>
          )}

          <div className="max-h-80 overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                {t("component.notificationBell.empty")}
              </p>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  className="flex gap-2 border-b border-border/40 px-3 py-3 transition-colors last:border-0 hover:bg-accent/30"
                >
                  <a href={n.url} onClick={() => setOpen(false)} className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                        {t(TYPE_LABEL_KEYS[n.type] ?? "component.notificationBell.type.default")}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {formatTime(n.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm font-medium text-foreground">{n.title}</p>
                    {n.body && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.body}</p>
                    )}
                  </a>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      void handleDelete(n.id);
                    }}
                    disabled={deletingId === n.id}
                    aria-label={
                      isStaff
                        ? t("component.notificationBell.deleteAria")
                        : t("component.notificationBell.hideAria")
                    }
                    className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-accent/40 text-muted-foreground shadow-sm transition-colors hover:border-destructive/40 hover:bg-destructive/15 hover:text-destructive disabled:opacity-50"
                  >
                    {deletingId === n.id ? (
                      <Loader2Icon className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <TrashIcon className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
