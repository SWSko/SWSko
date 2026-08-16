// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

/**
 * Zaistí, že Wrangler zahrnie skompilovaný WASM medzi worker moduly a opraví
 * cestu, ktorú Nitro pri no_bundle výstupe generuje z `_libs` mimo server root.
 */
function wranglerWasmSupport() {
  return {
    name: "sws-wrangler-wasm-rule",
    apply: "build" as const,
    buildApp: {
      order: "post" as const,
      handler: async () => {
        const { readFile, readdir, stat, writeFile } = await import("node:fs/promises");
        const { dirname, join } = await import("node:path");
        const path = join(process.cwd(), "dist/server/wrangler.json");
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

        const libsDir = join(dirname(path), "_libs");
        async function patchModules(directory: string): Promise<void> {
          const entries = await readdir(directory);
          await Promise.all(entries.map(async (entry) => {
            const modulePath = join(directory, entry);
            if ((await stat(modulePath)).isDirectory()) return patchModules(modulePath);
            if (!entry.endsWith(".mjs") && !entry.endsWith(".js")) return;
            const source = await readFile(modulePath, "utf8");
            const depth = modulePath.slice(libsDir.length + 1).split(/[\\/]/).length;
            const currentPrefix = "../".repeat(depth + 1);
            const wantedPrefix = "../".repeat(depth);
            const corrected = source.replaceAll(
              `import("${currentPrefix}wasm/`,
              `import("${wantedPrefix}wasm/`,
            );
            if (corrected !== source) await writeFile(modulePath, corrected);
          }));
        }
        try {
          await patchModules(libsDir);
        } catch {
          return;
        }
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
