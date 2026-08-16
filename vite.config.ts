// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

/**
 * Nitro uloží WASM do `dist/server/wasm`, no import v module pod `_libs`
 * občas vygeneruje ako `../../wasm` namiesto `../wasm`. Opravíme cestu a
 * zároveň zaistíme, že Wrangler zahrnie skompilovaný WASM medzi moduly.
 */
function wranglerWasmSupport() {
  let root = process.cwd();
  return {
    name: "sws-wrangler-wasm-rule",
    apply: "build" as const,
    generateBundle(
      _options: unknown,
      bundle: Record<string, { type: string; code?: string }>,
    ) {
      for (const output of Object.values(bundle)) {
        if (output.type !== "chunk" || !output.code) continue;
        output.code = output.code.replaceAll(
          'import("../../wasm/',
          'import("../wasm/',
        );
      }
    },
    configResolved(config: { root: string }) {
      root = config.root;
    },
    buildApp: {
      order: "post" as const,
      handler: async () => {
        const { readFile, readdir, writeFile } = await import("node:fs/promises");
        const { join } = await import("node:path");
        const path = join(root, "dist/server/wrangler.json");
        let config: Record<string, unknown>;
        try {
          config = JSON.parse(await readFile(path, "utf8"));
        } catch {
          return;
        }
        const rules = Array.isArray(config["rules"]) ? [...(config["rules"] as unknown[])] : [];
        const hasWasm = rules.some(
          (rule) =>
            typeof rule === "object" &&
            rule !== null &&
            Array.isArray((rule as { globs?: unknown }).globs) &&
            ((rule as { globs: unknown[] }).globs as unknown[]).some(
              (glob) => typeof glob === "string" && glob.endsWith(".wasm"),
            ),
        );
        if (!hasWasm) {
          rules.push({ type: "CompiledWasm", globs: ["**/*.wasm"] });
          await writeFile(path, JSON.stringify({ ...config, rules }, null, 2));
        }

        const libsDir = join(root, "dist/server/_libs");
        let files: string[] = [];
        try {
          files = await readdir(libsDir);
        } catch {
          return;
        }
        await Promise.all(
          files
            .filter((file) => file.endsWith(".mjs") || file.endsWith(".js"))
            .map(async (file) => {
              const modulePath = join(libsDir, file);
              const source = await readFile(modulePath, "utf8");
              const corrected = source.replaceAll(
                'import("../../wasm/',
                'import("../wasm/',
              );
              if (corrected !== source) await writeFile(modulePath, corrected);
            }),
        );
      },
    },
  };
}

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [wranglerWasmSupport()],
  },
});
