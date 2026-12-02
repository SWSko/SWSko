import { createFileRoute } from "@tanstack/react-router";

/** Názov balíka Android aplikácie (TWA). Po zverejnení v Google Play sa už nesmie meniť. */
const ANDROID_PACKAGE = "sk.swsko.app";

/**
 * SHA-256 odtlačky podpisových certifikátov aplikácie (formát „AA:BB:…“).
 * Patrí sem odtlačok upload kľúča a pri Google Play App Signing aj odtlačok
 * z Play Console (Nastavenie → Integrita aplikácie). Kým tu odtlačok nie je,
 * aplikácia zobrazuje hore lištu s adresou webu.
 */
const SHA256_FINGERPRINTS: string[] = [];

export const Route = createFileRoute("/.well-known/assetlinks.json")({
  server: {
    handlers: {
      GET: async () => {
        const body = SHA256_FINGERPRINTS.length
          ? [
              {
                relation: ["delegate_permission/common.handle_all_urls"],
                target: {
                  namespace: "android_app",
                  package_name: ANDROID_PACKAGE,
                  sha256_cert_fingerprints: SHA256_FINGERPRINTS,
                },
              },
            ]
          : [];
        return new Response(JSON.stringify(body, null, 2), {
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
