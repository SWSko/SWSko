/**
 * Bezpečnostné hlavičky stránok. Vložiť web do cudzej stránky smie len editor Lovable;
 * výnimkou je radarový widget (/widget/…), ktorý je na vkladanie určený.
 */
export function withSecurityHeaders(request: Request, response: Response): Response {
  if (!(response.headers.get("content-type") ?? "").includes("text/html")) return response;
  const embeddable = new URL(request.url).pathname.startsWith("/widget/");
  const headers = new Headers(response.headers);
  headers.set(
    "content-security-policy",
    [
      "base-uri 'self'",
      "object-src 'none'",
      ...(embeddable
        ? []
        : [
            "frame-ancestors 'self' https://lovable.dev https://*.lovable.dev https://*.lovable.app https://*.lovableproject.com",
          ]),
    ].join("; "),
  );
  headers.set(
    "permissions-policy",
    "geolocation=(self), camera=(), microphone=(), payment=(), usb=()",
  );
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
