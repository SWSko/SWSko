/** Serverové rasterizovanie SVG na PNG (beží aj v edge runtime). */
import { Resvg, initResvg } from "@cf-wasm/resvg/others";

const FONT_URLS = [
  "https://cdn.jsdelivr.net/npm/@expo-google-fonts/inter@0.2.3/Inter_400Regular.ttf",
  "https://cdn.jsdelivr.net/npm/@expo-google-fonts/inter@0.2.3/Inter_700Bold.ttf",
  "https://cdn.jsdelivr.net/npm/@expo-google-fonts/inter@0.2.3/Inter_900Black.ttf",
];

/** Záložný zdroj WASM, ak by vlastná doména nebola dostupná. */
const WASM_FALLBACK_URL =
  "https://cdn.jsdelivr.net/npm/@cf-wasm/resvg@0.4.0/dist/lib/resvg.wasm";

let fonts: Promise<Uint8Array[]> | null = null;
let wasm: Promise<void> | null = null;

async function fetchWasm(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  if (buf.byteLength < 100_000) throw new Error("neplatný WASM súbor");
  return buf;
}

/**
 * Načíta rasterizačné jadro (WASM) až za behu — v nasadenom prostredí sa
 * nedá spoľahnúť na to, že sa priloží k zostavenému kódu.
 */
async function ensureWasm(origin?: string): Promise<void> {
  if (initResvg.ready) return;
  // Modul môže byť v jednom workeri načítaný vo viacerých bundloch. Stav
  // knižnice je preto spoľahlivejší než vlastný príznak v tomto module.
  if (initResvg.initialized) {
    await initResvg.ensure();
    return;
  }
  if (!wasm) {
    wasm = (async () => {
      // 1) Edge runtime (Cloudflare) nedovoľuje kompilovať WASM zo stiahnutých
      // bajtov („Wasm code generation disallowed by embedder“). Modul sa preto
      // musí priložiť už pri zostavení — to rieši variant „workerd“.
      try {
        await import("@cf-wasm/resvg/workerd");
        await initResvg.ensure();
        return;
      } catch (err) {
        // Ak sa priložený modul nenačíta (napr. „No such module wasm/...“),
        // nesmieme skončiť chybou — skúsime ešte stiahnutie WASM.
        void err;
      }
      // 2) Záloha pre prostredia, kde sa WASM modul nedá priložiť.
      return fetchAndInit(origin);
    })();
    wasm.catch(() => {
      // Výpadok siete dovolí ďalšiemu requestu skúsiť načítanie znova.
      if (!initResvg.initialized) wasm = null;
    });
  }
  return wasm;
}

async function fetchAndInit(origin?: string): Promise<void> {
    const urls = [
      origin ? `${origin.replace(/\/$/, "")}/wasm/resvg.wasm` : null,
      WASM_FALLBACK_URL,
    ].filter(Boolean) as string[];
      let last: unknown = null;
      for (const url of urls) {
        try {
          const bytes = await fetchWasm(url);
          if (initResvg.ready) return;
          if (initResvg.initialized) {
            await initResvg.ensure();
            return;
          }
          await initResvg(bytes);
          return;
        } catch (err) {
          // Súbežný bundle mohol inicializáciu začať medzi kontrolou a volaním.
          // Počkáme na jeho promise; nesmieme pokračovať skôr, než je WASM ready.
          if (err instanceof Error && /already called/i.test(err.message)) {
            await initResvg.ensure();
            return;
          }
          last = err;
        }
      }
      throw new Error(
        `Nepodarilo sa načítať rasterizačné jadro (WASM): ${
          last instanceof Error ? last.message : String(last)
        }`,
      );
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
export async function svgToPng(
  svg: string,
  width: number,
  origin?: string,
): Promise<Uint8Array> {
  const [fontBuffers] = await Promise.all([ensureFonts(), ensureWasm(origin)]);
  // async() vždy počká na dokončenie initResvg; konštruktor priamo je pri
  // súbežných requestoch náchylný na „Resvg is not yet ready“.
  const resvg = await Resvg.async(svg, {
    fitTo: { mode: "width", value: width },
    font: { fontBuffers, defaultFontFamily: "Inter", loadSystemFonts: false },
  });
  return resvg.render().asPng();
}
