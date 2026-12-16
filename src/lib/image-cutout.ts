/**
 * Vyreže mapu (hlavný objekt) z nahratého obrázka: odstráni jednoliate pozadie
 * od okrajov (flood fill) a oreže priehľadné okraje. Beží iba v prehliadači.
 */
export async function cutoutMapFromImage(src: string, tolerance = 42): Promise<string | null> {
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

    // Mapa je najväčšia súvislá farebná plocha. Na rozdiel od porovnávania
    // s farbou pozadia sa tak nestratí svetlomodrý východ a čierny tieň sa
    // nepovažuje za súčasť Slovenska.
    const colored = new Uint8Array(w * h);
    const minChroma = Math.max(24, Math.round(tolerance * 0.7));
    for (let i = 0; i < w * h; i++) {
      const o = i * 4;
      const hi = Math.max(px[o], px[o + 1], px[o + 2]);
      const lo = Math.min(px[o], px[o + 1], px[o + 2]);
      if (px[o + 3] > 0 && hi >= 48 && hi - lo >= minChroma) colored[i] = 1;
    }

    // Jemné uzavretie jednobodových medzier v červenom obryse mapy.
    const dilated = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        let hit = false;
        for (let dy = -1; dy <= 1 && !hit; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (colored[(y + dy) * w + x + dx]) {
              hit = true;
              break;
            }
          }
        }
        if (hit) dilated[y * w + x] = 1;
      }
    }
    const closed = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        let full = true;
        for (let dy = -1; dy <= 1 && full; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (!dilated[(y + dy) * w + x + dx]) {
              full = false;
              break;
            }
          }
        }
        if (full) closed[y * w + x] = 1;
      }
    }

    const visited = new Uint8Array(w * h);
    let main: number[] = [];
    for (let seed = 0; seed < w * h; seed++) {
      if (!closed[seed] || visited[seed]) continue;
      const component: number[] = [];
      const stack = [seed];
      visited[seed] = 1;
      while (stack.length) {
        const i = stack.pop();
        if (i === undefined) continue;
        component.push(i);
        const x = i % w;
        const y = (i - x) / w;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            const next = ny * w + nx;
            if (closed[next] && !visited[next]) {
              visited[next] = 1;
              stack.push(next);
            }
          }
        }
      }
      if (component.length > main.length) main = component;
    }
    if (!main.length) return null;

    let bx0 = w,
      by0 = h,
      bx1 = -1,
      by1 = -1;
    const boundary = new Uint8Array(w * h);
    for (const i of main) {
      boundary[i] = 1;
      const x = i % w;
      const y = (i - x) / w;
      bx0 = Math.min(bx0, x);
      bx1 = Math.max(bx1, x);
      by0 = Math.min(by0, y);
      by1 = Math.max(by1, y);
    }

    // Vyplníme iba vnútro uzavretého obrysu. Zachová to všetky okresné čiary
    // a obe farebné územia, ale nie vonkajší tieň, logo ani legendu.
    const outside = new Uint8Array(w * h);
    const outsideStack: number[] = [];
    const addOutside = (x: number, y: number) => {
      const i = y * w + x;
      if (!boundary[i] && !outside[i]) {
        outside[i] = 1;
        outsideStack.push(i);
      }
    };
    for (let x = bx0; x <= bx1; x++) {
      addOutside(x, by0);
      addOutside(x, by1);
    }
    for (let y = by0; y <= by1; y++) {
      addOutside(bx0, y);
      addOutside(bx1, y);
    }
    while (outsideStack.length) {
      const i = outsideStack.pop();
      if (i === undefined) continue;
      const x = i % w;
      const y = (i - x) / w;
      if (x > bx0) addOutside(x - 1, y);
      if (x < bx1) addOutside(x + 1, y);
      if (y > by0) addOutside(x, y - 1);
      if (y < by1) addOutside(x, y + 1);
    }
    const keep = new Uint8Array(w * h);
    for (let y = by0; y <= by1; y++) {
      for (let x = bx0; x <= bx1; x++) {
        const i = y * w + x;
        if (boundary[i] || !outside[i]) keep[i] = 1;
      }
    }

    // Odstránenie čiernych/šedých zvyškov (tieň, antialiasing) vnútri masky.
    for (let i = 0; i < w * h; i++) {
      if (!keep[i]) continue;
      const o = i * 4;
      const hi = Math.max(px[o], px[o + 1], px[o + 2]);
      const lo = Math.min(px[o], px[o + 1], px[o + 2]);
      if (hi < 70 && hi - lo < 22) keep[i] = 0;
    }

    // Zahodenie drobných izolovaných úlomkov (flakov) mimo hlavnej plochy.
    {
      const seen = new Uint8Array(w * h);
      let best: number[] = [];
      const comps: number[][] = [];
      for (let s = 0; s < w * h; s++) {
        if (!keep[s] || seen[s]) continue;
        const comp: number[] = [];
        const st = [s];
        seen[s] = 1;
        while (st.length) {
          const i = st.pop() as number;
          comp.push(i);
          const x = i % w;
          const y = (i - x) / w;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx;
              const ny = y + dy;
              if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
              const n = ny * w + nx;
              if (keep[n] && !seen[n]) {
                seen[n] = 1;
                st.push(n);
              }
            }
          }
        }
        comps.push(comp);
        if (comp.length > best.length) best = comp;
      }
      // Ponecháme iba jednu súvislú plochu mapy – všetko ostatné (tmavé fľaky
      // pod mapou, tiene, útržky) zahodíme.
      for (const comp of comps) {
        if (comp === best) continue;
        for (const i of comp) keep[i] = 0;
      }
    }

    // Zacelenie dier vnútri mapy (tmavé mestá/značky boli odstránené a robili
    // biele bodky) – všetko, čo nie je spojené s okolím mapy, vrátime späť.
    {
      const outer = new Uint8Array(w * h);
      const st: number[] = [];
      const push = (x: number, y: number) => {
        const i = y * w + x;
        if (!keep[i] && !outer[i]) {
          outer[i] = 1;
          st.push(i);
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
      while (st.length) {
        const i = st.pop() as number;
        const x = i % w;
        const y = (i - x) / w;
        if (x > 0) push(x - 1, y);
        if (x < w - 1) push(x + 1, y);
        if (y > 0) push(x, y - 1);
        if (y < h - 1) push(x, y + 1);
      }
      for (let i = 0; i < w * h; i++) if (!keep[i] && !outer[i]) keep[i] = 1;
    }

    for (let i = 0; i < w * h; i++) {
      if (!keep[i]) {
        const o = i * 4;
        px[o] = 0;
        px[o + 1] = 0;
        px[o + 2] = 0;
        px[o + 3] = 0;
      }
    }

    // Orez priehľadných okrajov najväčšieho objektu
    let minX = w,
      minY = h,
      maxX = -1,
      maxY = -1;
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
