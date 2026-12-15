/** Lovable AI gateway: text odpovede (stream SSE). Len na serveri. */
export async function streamText(
  apiKey: string,
  system: string,
  user: string,
  effort: "low" | "medium" = "medium",
): Promise<string> {
  const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({
      model: "openai/gpt-6-astra",
      instructions: system,
      input: user,
      stream: true,
      store: false,
      reasoning: { effort, summary: "auto" },
      include: ["reasoning.encrypted_content"],
    }),
  });
  if (!res.ok || !res.body) {
    const body = await res.text().catch(() => "");
    let msg = "";
    try {
      msg =
        (JSON.parse(body) as { error?: { message?: string }; message?: string }).error?.message ??
        "";
    } catch {
      /* ignore */
    }
    if (res.status === 402)
      throw new Error(msg || "Došli AI kredity. Doplň ich v nastaveniach pracovného priestoru.");
    if (res.status === 429) throw new Error("Príliš veľa požiadaviek na AI, skús to o chvíľu.");
    if (res.status === 403) throw new Error(msg || "AI služba odmietla požiadavku.");
    throw new Error(msg || `AI služba vrátila chybu ${res.status}.`);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const ev = JSON.parse(data) as {
          type?: string;
          delta?: string;
          error?: { message?: string };
        };
        if (ev.type === "response.output_text.delta" && ev.delta) text += ev.delta;
        if (ev.type === "error" || ev.type === "response.failed")
          throw new Error(ev.error?.message ?? "AI zlyhala.");
      } catch (e) {
        if (e instanceof SyntaxError) continue;
        throw e;
      }
    }
  }
  return text.trim();
}
