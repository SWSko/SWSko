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

    // Ponechaj mapu aj jej oddelené časti (napr. východ oddelený frontálnou
    // čiarou). Drobné objekty (titulky, logo, legenda) vyhodíme podľa veľkosti.
    const componentVisited = new Uint8Array(w * h);
    const components: number[][] = [];
    for (let seed = 0; seed < w * h; seed++) {
      if (removed[seed] || componentVisited[seed]) continue;
      const component: number[] = [];
      const componentStack = [seed];
      componentVisited[seed] = 1;
      while (componentStack.length) {
        const i = componentStack.pop();
        if (i === undefined) continue;
        component.push(i);
        const x = i % w;
        const y = (i - x) / w;
        const neighbors = [
          x > 0 ? i - 1 : -1,
          x < w - 1 ? i + 1 : -1,
          y > 0 ? i - w : -1,
          y < h - 1 ? i + w : -1,
        ];
        for (const next of neighbors) {
          if (next >= 0 && !removed[next] && !componentVisited[next]) {
            componentVisited[next] = 1;
            componentStack.push(next);
          }
        }
      }
      components.push(component);
    }
    if (!components.length) return null;
    const bbox = (c: number[]) => {
      let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (const i of c) {
        const x = i % w;
        const y = (i - x) / w;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
      return { x0, y0, x1, y1 };
    };
    // Najväčší objekt = telo mapy. K nemu pridáme len oddelené kúsky mapy,
    // t. j. tie, ktoré ležia v jeho blízkosti (napr. východ za frontálnou
    // čiarou). Logo, nadpis a legenda sú mimo — tie zahodíme.
    let main = components[0];
    for (const c of components) if (c.length > main.length) main = c;
    const mb = bbox(main);
    const minSize = main.length * 0.0015;
    const keep = new Uint8Array(w * h);
    for (const c of components) {
      if (c !== main) {
        if (c.length < minSize) continue;
        const b = bbox(c);
        // Iba kúsky, ktoré ležia priamo v ploche mapy (prekrývajú jej obálku).
        // Logo a blesk sú nad mapou / mimo nej — tie vypadnú.
        // Kúsky mapy sa prekrývajú s jej obálkou a nevytŕčajú výrazne von.
        // Logo a blesk sú nad mapou / mimo nej — tie vypadnú.
        const mw = mb.x1 - mb.x0 + 1;
        const mh = mb.y1 - mb.y0 + 1;
        const overlaps =
          b.x0 <= mb.x1 && b.x1 >= mb.x0 && b.y0 <= mb.y1 && b.y1 >= mb.y0;
        const outside =
          Math.max(0, mb.x0 - b.x0) + Math.max(0, b.x1 - mb.x1) > mw * 0.2 ||
          Math.max(0, mb.y0 - b.y0) + Math.max(0, b.y1 - mb.y1) > mh * 0.2;
        if (!overlaps || outside) continue;
      }
      for (const i of c) keep[i] = 1;
    }
    for (let i = 0; i < w * h; i++) {
      if (!keep[i]) px[i * 4 + 3] = 0;
    }

    // Orez priehľadných okrajov najväčšieho objektu
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (keep[y * w + x]) {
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
