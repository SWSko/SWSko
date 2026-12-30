// Video výškovej mapy (len admin): predpoveď od–do z práve zobrazených vrstiev.
import { encodeVideo } from "@/lib/map-video-encode";
import { videoDimensions, type VideoFormat } from "@/lib/map-video";
import { paintUpper, type UpperImageInput } from "@/lib/upper-export";
import { frameIsolines, type LineKind } from "@/lib/upper-render";
import type { UpperFrame } from "@/lib/upper-temp";

/**
 * Poradie snímok videa. Kde má model redší krok (po +144 h je 6 h namiesto 3 h),
 * snímka sa podrží dlhšie, aby čas vo videu plynul rovnomerne.
 */
export function videoSequence(times: string[], from: number, to: number): number[] {
  const at = times.map((t) => Date.parse(t));
  const gaps: number[] = [];
  for (let i = from; i < to; i++) gaps.push(at[i + 1]! - at[i]!);
  const min = Math.min(...gaps);
  const out: number[] = [];
  gaps.forEach((gap, k) => {
    for (let n = Math.max(1, Math.round(gap / min)); n > 0; n--) out.push(from + k);
  });
  out.push(to);
  return out;
}

export type UpperVideoInput = Omit<UpperImageInput, "frame" | "index" | "lines"> & {
  lineOn: Record<LineKind, boolean>;
};

export async function renderUpperVideo(
  inp: UpperVideoInput,
  o: {
    from: number;
    to: number;
    fps: number;
    format: VideoFormat;
    loadFrame: (i: number) => Promise<UpperFrame>;
    signal: AbortSignal;
    onStatus: (text: string) => void;
  },
) {
  const { lineOn, ...base } = inp;
  const total = o.to - o.from + 1;
  const frames = new Map<number, UpperFrame>();
  let next = o.from;
  o.onStatus(`Načítavam snímky modelu: 0 / ${total}`);
  await Promise.all(
    Array.from({ length: Math.min(4, total) }, async () => {
      while (next <= o.to) {
        const i = next++;
        o.signal.throwIfAborted();
        frames.set(i, await o.loadFrame(i));
        o.signal.throwIfAborted();
        o.onStatus(`Načítavam snímky modelu: ${frames.size} / ${total}`);
      }
    }),
  );
  const { width, height } = videoDimensions(o.format);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const sequence = videoSequence(inp.meta.times, o.from, o.to);
  let painted = -1;
  try {
    const blob = await encodeVideo({
      canvas,
      count: sequence.length,
      fps: o.fps,
      draw: async (k) => {
        const index = sequence[k]!;
        if (index === painted) return;
        const frame = frames.get(index)!;
        const lines = frameIsolines(inp.meta.grid, frame, lineOn, inp.fill);
        paintUpper(canvas, { ...base, frame, index, lines }, o.format, true);
        painted = index;
        // prehliadač medzi snímkami stihne prekresliť priebeh a zareagovať na zrušenie
        await new Promise((resolve) => setTimeout(resolve, 0));
      },
      signal: o.signal,
      onProgress: (done, all) => o.onStatus(`Pripravujem video: ${done} / ${all} snímok`),
    });
    o.signal.throwIfAborted();
    return {
      blob,
      extension: blob.type.startsWith("video/mp4") ? "mp4" : "webm",
      seconds: Math.round(sequence.length / o.fps),
    };
  } finally {
    canvas.width = canvas.height = 1;
  }
}
