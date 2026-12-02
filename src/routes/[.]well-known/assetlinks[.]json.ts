import { createFileRoute } from "@tanstack/react-router";

/** Názov balíka Android aplikácie (TWA). Po zverejnení v Google Play sa už nesmie meniť. */
const ANDROID_PACKAGE = "sk.swsko.app";

/**
 * SHA-256 odtlačky podpisových certifikátov aplikácie (formát „AA:BB:…“).
 * Patrí sem odtlačok upload kľúča a pri Google Play App Signing aj odtlačok
 * z Play Console (Nastavenie → Integrita aplikácie). Kým tu odtlačok nie je,
 * aplikácia zobrazuje hore lištu s adresou webu.
 */
const SHA256_FINGERPRINTS: string[] = [
  // upload kľúč (android-app/sws-upload.keystore)
  "E5:98:E2:E1:04:AE:8A:46:BE:02:F1:8A:44:61:BB:3E:62:5D:39:7F:E5:E7:F8:69:69:D4:56:A6:31:48:FC:8F",
  // kľúč Google Play App Signing (Play Console → Podpisovanie aplikácií) – aplikácia z Google Play
  "01:76:BA:F1:37:09:AF:57:59:5D:49:7D:E1:BC:FA:D7:56:E7:60:F1:FA:CF:54:25:79:8A:D5:EE:62:D9:E0:4C",
];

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
