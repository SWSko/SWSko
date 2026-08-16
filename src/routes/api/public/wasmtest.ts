import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/wasmtest")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const m = await import("@cf-wasm/resvg/workerd");
          const staticOk = !!m.resvgWasmModule;
          const { svgToPng } = await import("@/lib/svg-render.server");
          const png = await svgToPng(
            '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="red"/></svg>',
            40,
          );
          return new Response(JSON.stringify({ ok: true, bytes: png.length, staticOk }));
        } catch (e) {
          return new Response(JSON.stringify({ ok: false, err: String(e) }));
        }
      },
    },
  },
});
