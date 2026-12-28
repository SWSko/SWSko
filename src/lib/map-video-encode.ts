import { preferredVideoMime } from "@/lib/map-video";
import { writeMp4, type Mp4Sample } from "@/lib/mp4";

/** Facebook aj Instagram čakajú bežných 30 snímok za sekundu, preto sa každá mapa zopakuje. */
export const OUTPUT_FPS = 30;
const CODECS = ["avc1.640028", "avc1.4d0028", "avc1.42e028"];

/** Koľko výstupných snímok predchádza k-tej mape. */
export const startTick = (k: number, fps: number) => Math.round((k * OUTPUT_FPS) / fps);

async function fastConfig(width: number, height: number): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === "undefined") return null;
  for (const codec of CODECS) {
    const config: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate: 8_000_000,
      framerate: OUTPUT_FPS,
      avc: { format: "avc" },
    };
    try {
      if ((await VideoEncoder.isConfigSupported(config)).supported) return config;
    } catch {
      // tento profil prehliadač nepozná, skúsime ďalší
    }
  }
  return null;
}

export type VideoOutput = "fast" | "mp4" | "webm" | null;

/** Ako vie tento prehliadač video vyrobiť; "fast" = MP4 rýchlejšie než v reálnom čase. */
export async function videoOutput(width: number, height: number): Promise<VideoOutput> {
  if (await fastConfig(width, height)) return "fast";
  const mime = recorderMime();
  return mime ? (mime.startsWith("video/mp4") ? "mp4" : "webm") : null;
}

const recorderMime = () =>
  preferredVideoMime(
    (m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m),
  );

type Job = {
  canvas: HTMLCanvasElement;
  count: number;
  fps: number;
  draw: (index: number) => Promise<void>;
  signal: AbortSignal;
  onProgress: (done: number, total: number) => void;
};

export async function encodeVideo(job: Job): Promise<Blob> {
  const config = await fastConfig(job.canvas.width, job.canvas.height);
  if (!config) return record(job);
  const samples: Mp4Sample[] = [];
  let meta: VideoDecoderConfig | undefined;
  let failure: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, m) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push({
        data,
        key: chunk.type === "key",
        pts: Math.round((chunk.timestamp * OUTPUT_FPS) / 1_000_000),
      });
      meta ??= m?.decoderConfig;
    },
    error: (e) => {
      failure = e;
    },
  });
  const check = () => {
    job.signal.throwIfAborted();
    if (failure) throw new Error("Kódovanie videa zlyhalo. Skúste to znova.");
  };
  try {
    encoder.configure(config);
    const stamp = (tick: number) => Math.round((tick * 1_000_000) / OUTPUT_FPS);
    for (let i = 0; i < job.count; i++) {
      check();
      await job.draw(i);
      check();
      const first = new VideoFrame(job.canvas, { timestamp: stamp(startTick(i, job.fps)) });
      try {
        for (let t = startTick(i, job.fps); t < startTick(i + 1, job.fps); t++) {
          const frame = new VideoFrame(first, { timestamp: stamp(t) });
          encoder.encode(frame, { keyFrame: t % (2 * OUTPUT_FPS) === 0 });
          frame.close();
        }
      } finally {
        first.close();
      }
      while (encoder.encodeQueueSize > 20) {
        await new Promise<void>((resolve) => {
          encoder.addEventListener("dequeue", () => resolve(), { once: true });
          // poistka, ak by kodér po chybe už žiadnu udalosť neposlal
          setTimeout(resolve, 250);
        });
        check();
      }
      job.onProgress(i + 1, job.count);
    }
    await encoder.flush();
    check();
  } catch (e) {
    check();
    throw e;
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
  if (!samples.length || !meta?.description)
    throw new Error("Prehliadač vytvoril prázdne video. Skúste to znova.");
  const d = meta.description;
  const avcC = ArrayBuffer.isView(d)
    ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength)
    : new Uint8Array(d);
  return writeMp4(samples, {
    width: config.width,
    height: config.height,
    fps: OUTPUT_FPS,
    avcC,
    ...(meta.colorSpace ? { color: meta.colorSpace } : {}),
  });
}

/** Záloha pre prehliadače bez WebCodecs: nahráva v reálnom čase, trvá teda toľko, koľko video. */
async function record(job: Job): Promise<Blob> {
  const mime = recorderMime();
  if (!mime) throw new Error("Tento prehliadač nepodporuje MP4 ani WebM. Skúste aktuálny Chrome.");
  await job.draw(0);
  const stream = job.canvas.captureStream(0);
  const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  const completed = new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.onerror = () => reject(new Error("Kódovanie videa zlyhalo."));
    recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
  });
  void completed.catch(() => {});
  try {
    recorder.start(1000);
    for (let i = 0; i < job.count; i++) {
      job.signal.throwIfAborted();
      if (i) {
        // kým sa kreslí ďalšia mapa, predchádzajúca sa nenahráva
        recorder.pause();
        await job.draw(i);
        recorder.resume();
      }
      const ticks = startTick(i + 1, job.fps) - startTick(i, job.fps);
      for (let t = 0; t < ticks; t++) {
        track.requestFrame();
        await new Promise((resolve) => setTimeout(resolve, 1000 / OUTPUT_FPS));
        job.signal.throwIfAborted();
      }
      job.onProgress(i + 1, job.count);
    }
    recorder.stop();
    const blob = await completed;
    if (!blob.size) throw new Error("Prehliadač vytvoril prázdne video.");
    return blob;
  } finally {
    if (recorder.state !== "inactive") recorder.stop();
    for (const t of stream.getTracks()) t.stop();
  }
}
