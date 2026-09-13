import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { MessagesSquare, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useIsStaff } from "@/hooks/useIsStaff";
import { useT } from "@/i18n";

export const Route = createFileRoute("/chat")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/chat" },
      { title: "Živý chat — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Živý chat komunity SWS. Píšte o počasí v reálnom čase — správy sa po 24 hodinách automaticky mažú.",
      },
      { property: "og:title", content: "Živý chat — Severe Weather Slovakia" },
      {
        property: "og:description",
        content: "Komunikujte s komunitou o aktuálnom počasí naživo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/chat" }],
  }),
  component: ChatPage,
});

type ChatMessage = {
  id: string;
  user_id?: string | null;
  author_name: string;
  body: string;
  created_at: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" });
}

function ChatPage() {
  const t = useT();
  const { user, isAuthed, loading } = useCurrentUser();
  const { isStaff } = useIsStaff();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const listRef = useRef<HTMLDivElement>(null);

  const authorName = useMemo(
    () => user?.displayName || user?.username || user?.email?.split("@")[0] || t("page.chat.defaultUser"),
    [user],
  );

  useEffect(() => {
    let active = true;

    async function load() {
      const since = new Date(Date.now() - DAY_MS).toISOString();
      const { data, error } = await supabase
        .from("chat_messages")
        .select(
          user ? "id, user_id, author_name, body, created_at" : "id, author_name, body, created_at",
        )
        .gte("created_at", since)
        .order("created_at", { ascending: true })
        .limit(300);
      if (!active) return;
      if (error) toast.error(t("page.chat.loadError"));
      setMessages((data as unknown as ChatMessage[]) ?? []);
      setLoadingMessages(false);

    }

    load();

    const channel = supabase
      .channel("chat-messages")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages" },
        (payload) => {
          const raw = payload.new as ChatMessage;
          const msg: ChatMessage = user ? raw : { ...raw, user_id: null };
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        },

      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "chat_messages" },
        (payload) => {
          const removed = payload.old as { id?: string };
          setMessages((prev) => prev.filter((m) => m.id !== removed.id));
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  async function send() {
    const body = text.trim();
    if (!body || !user) return;
    setSending(true);
    const { error } = await supabase
      .from("chat_messages")
      .insert({ user_id: user.id, author_name: authorName, body: body.slice(0, 1000) });
    setSending(false);
    if (error) {
      toast.error(t("page.chat.sendError"));
      return;
    }
    setText("");
  }

  async function remove(id: string) {
    const { error } = await supabase.from("chat_messages").delete().eq("id", id);
    if (error) {
      toast.error(t("page.chat.deleteError"));
      return;
    }
    setMessages((prev) => prev.filter((m) => m.id !== id));
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <header className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <MessagesSquare className="h-6 w-6 text-primary" />
          {t("page.chat.title")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("page.chat.subtitle")}</p>
      </header>

      <div className="rounded-xl border border-border/60 bg-card/40">
        <div ref={listRef} className="h-[60vh] space-y-3 overflow-y-auto p-4">
          {loadingMessages ? (
            <p className="text-sm text-muted-foreground">{t("page.chat.loadingMessages")}</p>
          ) : messages.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("page.chat.empty")}</p>
          ) : (
            messages.map((m) => {
              const mine = m.user_id === user?.id;
              return (
                <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`group max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                      mine
                        ? "bg-primary text-primary-foreground"
                        : "border border-border/60 bg-background"
                    }`}
                  >
                    <div className="mb-0.5 flex items-center gap-2 text-[11px] opacity-80">
                      <span className="font-semibold">{m.author_name}</span>
                      <span>{formatTime(m.created_at)}</span>
                      {(mine || isStaff) && (
                        <button
                          type="button"
                          aria-label={t("page.chat.deleteAria")}
                          onClick={() => remove(m.id)}
                          className="opacity-0 transition-opacity group-hover:opacity-100"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="border-t border-border/60 p-3">
          {loading ? null : isAuthed ? (
            <div className="flex items-end gap-2">
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                maxLength={1000}
                rows={2}
                placeholder={t("page.chat.placeholder")}
                className="min-h-[44px] resize-none"
              />
              <Button type="button" onClick={() => void send()} disabled={sending || !text.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("page.chat.signInPrefix")}{" "}
              <Link to="/auth" className="font-semibold text-primary hover:underline">
                {t("page.chat.signIn")}
              </Link>
              .
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
