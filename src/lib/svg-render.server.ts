/** Serverové rasterizovanie SVG na PNG (beží aj v edge runtime). */
import { Resvg } from "@cf-wasm/resvg";

const FONT_URLS = [
  "https://cdn.jsdelivr.net/npm/@expo-google-fonts/inter@0.2.3/Inter_400Regular.ttf",
  "https://cdn.jsdelivr.net/npm/@expo-google-fonts/inter@0.2.3/Inter_700Bold.ttf",
  "https://cdn.jsdelivr.net/npm/@expo-google-fonts/inter@0.2.3/Inter_900Black.ttf",
];

let fonts: Promise<Uint8Array[]> | null = null;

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
  const fontBuffers = await ensureFonts();
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: { fontBuffers, defaultFontFamily: "Inter", loadSystemFonts: false },
  });
  return resvg.render().asPng();
}
