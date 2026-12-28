import { expect, it } from "vitest";
import { writeMp4 } from "./mp4";

it("MP4 má hlavičku pred údajmi a stopa ukazuje na prvú snímku", async () => {
  const data = [Uint8Array.of(1, 2, 3), Uint8Array.of(4, 5)];
  const blob = writeMp4(
    data.map((d, i) => ({ data: d, key: i === 0, pts: i })),
    { width: 1080, height: 1920, fps: 30, avcC: Uint8Array.of(1, 2, 3, 4) },
  );
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const boxes: string[] = [];
  for (let at = 0; at < bytes.length; at += view.getUint32(at))
    boxes.push(String.fromCharCode(...bytes.slice(at + 4, at + 8)));
  expect(boxes).toEqual(["ftyp", "moov", "mdat"]);
  const stco = String.fromCharCode(...bytes).indexOf("stco");
  const offset = view.getUint32(stco + 12);
  expect([...bytes.slice(offset)]).toEqual([1, 2, 3, 4, 5]);
});
