/** Serverové rasterizovanie SVG na PNG (beží aj v edge runtime). */
import { initWasm, Resvg } from "@resvg/resvg-wasm";

const WASM_URL = "https://cdn.jsdelivr.net/npm/@resvg/resvg-wasm@2.6.2/index_bg.wasm";
const FONT_URLS = [
  "https://cdn.jsdelivr.net/npm/@expo-google-fonts/inter@0.2.3/Inter_400Regular.ttf",
  "https://cdn.jsdelivr.net/npm/@expo-google-fonts/inter@0.2.3/Inter_700Bold.ttf",
  "https://cdn.jsdelivr.net/npm/@expo-google-fonts/inter@0.2.3/Inter_900Black.ttf",
];

let wasmReady: Promise<void> | null = null;
let fonts: Promise<Uint8Array[]> | null = null;

async function ensureWasm(): Promise<void> {
  if (!wasmReady) {
    wasmReady = (async () => {
      // Edge runtime (Cloudflare Worker) nedovolí kompilovať WASM z bajtov za behu,
      // preto ho načítame ako modul zabalený pri builde. Fallback pre lokálny Node.
      try {
        const mod = await import("@resvg/resvg-wasm/index_bg.wasm?module");
        await initWasm(mod.default);
      } catch {
        const res = await fetch(WASM_URL);
        if (!res.ok) throw new Error(`Nepodarilo sa načítať renderer (HTTP ${res.status}).`);
        await initWasm(await res.arrayBuffer());
      }
    })().catch((err) => {
      wasmReady = null;
      throw err;
    });
  }
  return wasmReady;
}

async function ensureFonts(): Promise<Uint8Array[]> {
  if (!fonts) {
    fonts = Promise.all(
      FONT_URLS.map(async (url) => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Nepodarilo sa načítať font (HTTP ${res.status}).`);
        return new Uint8Array(await res.arrayBuffer());
      }),
    ).catch((err) => {
      fonts = null;
      throw err;
    });
  }
  return fonts;
}

/** Prevedie SVG reťazec na PNG bajty. */
export async function svgToPng(svg: string, width: number): Promise<Uint8Array> {
  await ensureWasm();
  const fontBuffers = await ensureFonts();
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: { fontBuffers, defaultFontFamily: "Inter", loadSystemFonts: false },
  });
  return resvg.render().asPng();
}
