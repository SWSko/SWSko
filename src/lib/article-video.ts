/** Najväčšie video v aktualite (limit úložiska na jeden súbor). */
export const VIDEO_MAX_MB = 50;

/** Overí, že sa video dá prehrať na webe; inak vyhodí zrozumiteľnú chybu. */
export async function checkVideo(file: File): Promise<void> {
  const mb = file.size / 1_048_576;
  if (mb > VIDEO_MAX_MB)
    throw new Error(
      `Video má ${Math.ceil(mb)} MB, najviac môže mať ${VIDEO_MAX_MB} MB. Skráť ho alebo zmenši jeho kvalitu.`,
    );
  const url = URL.createObjectURL(file);
  try {
    await new Promise<void>((resolve, reject) => {
      const fail = () =>
        reject(new Error("Toto video sa na webe nedá prehrať. Ulož ho ako MP4 (H.264)."));
      const video = document.createElement("video");
      const timer = setTimeout(fail, 15_000);
      video.preload = "metadata";
      video.muted = true;
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        // nepodporovaný obraz (napr. HEVC) prehliadač ohlási nulovou šírkou
        if (video.videoWidth > 0) resolve();
        else fail();
      };
      video.onerror = () => {
        clearTimeout(timer);
        fail();
      };
      video.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Prípona a typ súboru v úložisku; MOV z iPhonu prehliadače prehrajú ako MP4. */
export function videoFileType(file: { type: string }): { ext: string; contentType: string } {
  return file.type === "video/webm"
    ? { ext: "webm", contentType: "video/webm" }
    : { ext: "mp4", contentType: "video/mp4" };
}
