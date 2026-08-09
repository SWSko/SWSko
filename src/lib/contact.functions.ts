import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const InputSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(200),
  message: z.string().trim().min(1).max(5000),
});

export const sendContactMessage = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => InputSchema.parse(data))
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    const senderDomain = process.env.SENDER_DOMAIN;

    if (!apiKey || !senderDomain) {
      // Email infrastructure is not yet configured. Log so the user can
      // still receive the message via server logs until DNS is set up.
      console.warn("[contact] Email not configured yet — message received:", data);
      return { ok: true, delivered: false };
    }

    const escape = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

    const html = `
      <h2>Nová správa z kontaktného formulára</h2>
      <p><strong>Meno:</strong> ${escape(data.name)}</p>
      <p><strong>E-mail:</strong> ${escape(data.email)}</p>
      <p><strong>Správa:</strong></p>
      <p style="white-space:pre-wrap">${escape(data.message)}</p>
    `;

    const res = await fetch("https://api.lovable.app/v1/email/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: `Kontakt SWS <kontakt@${senderDomain}>`,
        to: ["info@swsko.sk"],
        replyTo: data.email,
        subject: `Kontakt: ${data.name}`,
        html,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("[contact] send failed", res.status, text);
      throw new Error("Email send failed");
    }

    return { ok: true, delivered: true };
  });
