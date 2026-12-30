import { afterEach, describe, expect, it, vi } from "vitest";
import { saveVideo } from "./save-video";

function device(userAgent: string, maxTouchPoints: number) {
  const share = vi.fn(async () => undefined);
  const link = { href: "", download: "", click: vi.fn(), remove: vi.fn() };
  vi.stubGlobal("navigator", { userAgent, maxTouchPoints, share, canShare: () => true });
  vi.stubGlobal("document", { createElement: () => link, body: { appendChild: vi.fn() } });
  return { share, link };
}
const blob = new Blob(["x"], { type: "video/mp4" });

describe("saveVideo", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("na Androide video rovno stiahne, zdieľanie neotvorí", async () => {
    const { share, link } = device("Mozilla/5.0 (Linux; Android 14) Chrome/140 Mobile", 5);
    await saveVideo(blob, "mapa.mp4", "Mapa");
    expect(share).not.toHaveBeenCalled();
    expect(link.click).toHaveBeenCalledOnce();
    expect(link.download).toBe("mapa.mp4");
  });
  it.each([
    ["iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"],
    ["iPad", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"],
  ])("na zariadení %s ponúkne systémové uloženie", async (_, ua) => {
    const { share, link } = device(ua, 5);
    await saveVideo(blob, "mapa.mp4", "Mapa");
    expect(share).toHaveBeenCalledOnce();
    expect(link.click).not.toHaveBeenCalled();
  });
  it("na počítači video stiahne", async () => {
    const { share, link } = device("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0);
    await saveVideo(blob, "mapa.mp4", "Mapa");
    expect(share).not.toHaveBeenCalled();
    expect(link.click).toHaveBeenCalledOnce();
  });
});
