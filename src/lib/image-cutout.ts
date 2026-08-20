/**
 * Vyreže mapu (hlavný objekt) z nahratého obrázka: odstráni jednoliate pozadie
 * od okrajov (flood fill) a oreže priehľadné okraje. Beží iba v prehliadači.
 */
export async function cutoutMapFromImage(
  src: string,
  tolerance = 42,
): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    const loaded = await new Promise<boolean>((resolve) => {
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = src;
    });
    if (!loaded || !img.naturalWidth) return null;

    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);

    let data: ImageData;
    try {
      data = ctx.getImageData(0, 0, w, h);
    } catch {
      return null; // tainted canvas (CORS)
    }
    const px = data.data;

    const at = (x: number, y: number) => (y * w + x) * 4;
    // Referenčná farba pozadia = priemer rohov
    const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)];
    let br = 0, bg = 0, bb = 0;
    for (const c of corners) {
      br += px[c];
      bg += px[c + 1];
      bb += px[c + 2];
    }
    br /= 4;
    bg /= 4;
    bb /= 4;

    const visited = new Uint8Array(w * h);
    const stack: number[] = [];
    const push = (x: number, y: number) => {
      const i = y * w + x;
      if (!visited[i]) {
        visited[i] = 1;
        stack.push(i);
      }
    };
    for (let x = 0; x < w; x++) {
      push(x, 0);
      push(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      push(0, y);
      push(w - 1, y);
    }

    const tol2 = tolerance * tolerance * 3;
    const removed = new Uint8Array(w * h);
    while (stack.length) {
      const i = stack.pop() as number;
      const o = i * 4;
      const dr = px[o] - br;
      const dg = px[o + 1] - bg;
      const db = px[o + 2] - bb;
      if (dr * dr + dg * dg + db * db > tol2) continue;
      removed[i] = 1;
      px[o + 3] = 0;
      const x = i % w;
      const y = (i - x) / w;
      if (x > 0) push(x - 1, y);
      if (x < w - 1) push(x + 1, y);
      if (y > 0) push(x, y - 1);
      if (y < h - 1) push(x, y + 1);
    }

    // Orez priehľadných okrajov
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!removed[y * w + x]) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return null;
    const keptRatio = ((maxX - minX + 1) * (maxY - minY + 1)) / (w * h);
    if (keptRatio < 0.02) return null;

    ctx.putImageData(data, 0, 0);
    const pad = 4;
    const cx = Math.max(0, minX - pad);
    const cy = Math.max(0, minY - pad);
    const cw = Math.min(w, maxX + pad) - cx + 1;
    const ch = Math.min(h, maxY + pad) - cy + 1;
    const out = document.createElement("canvas");
    out.width = cw;
    out.height = ch;
    const octx = out.getContext("2d");
    if (!octx) return null;
    octx.drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);
    return out.toDataURL("image/png");
  } catch {
    return null;
  }
}
