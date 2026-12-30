/** iPhone a iPad (ten sa hlási ako Mac s dotykovou obrazovkou). */
const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/**
 * Stiahne hotové video. Len na iPhone a iPade otvorí systémovú ponuku, lebo do Fotiek sa
 * video dá uložiť iba cez ňu („Uložiť video“). Volať priamo po kliknutí používateľa.
 */
export async function saveVideo(blob: Blob, filename: string, title: string) {
  const file = new File([blob], filename, { type: blob.type });
  if (isIos() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
