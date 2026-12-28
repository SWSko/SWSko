/**
 * Najmenší možný zápis MP4 s jednou obrazovou stopou H.264. Vstupom sú hotové snímky z WebCodecs,
 * hlavička je na začiatku súboru, aby sa video dalo hneď prehrať a nahrať na Facebook a Instagram.
 */
export type Mp4Sample = {
  data: Uint8Array;
  key: boolean;
  /** čas zobrazenia v tikoch */ pts: number;
};

const text = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const u16 = (...v: number[]) => Uint8Array.from(v.flatMap((n) => [(n >> 8) & 255, n & 255]));
const u32 = (...v: number[]) =>
  Uint8Array.from(v.flatMap((n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]));

function join(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
function box(type: string, ...parts: Uint8Array[]): Uint8Array {
  const body = join(parts);
  return join([u32(body.length + 8), text(type), body]);
}

const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

const PRIMARIES: Record<string, number> = { bt709: 1, bt470bg: 5, smpte170m: 6 };
const TRANSFER: Record<string, number> = { bt709: 1, smpte170m: 6, "iec61966-2-1": 13 };
const SPACE: Record<string, number> = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 };

export type Mp4Options = {
  width: number;
  height: number;
  /** tikov za sekundu; každá snímka trvá jeden tik */
  fps: number;
  /** obsah avcC z decoderConfig.description */
  avcC: Uint8Array;
  color?: {
    primaries?: string | null;
    transfer?: string | null;
    matrix?: string | null;
    fullRange?: boolean | null;
  };
};

/** Snímky musia byť v poradí, v akom ich vydal kodér. */
export function writeMp4(samples: Mp4Sample[], o: Mp4Options): Blob {
  const n = samples.length;
  const start = samples.reduce((min, s) => Math.min(min, s.pts), Infinity);
  const offsets = samples.map((s, i) => s.pts - start - i);
  const keys = samples.flatMap((s, i) => (s.key ? [i + 1] : []));
  const color = o.color;
  const avc1 = box(
    "avc1",
    u32(0),
    u16(0, 1),
    u32(0, 0, 0, 0),
    u16(o.width, o.height),
    u32(0x480000, 0x480000, 0),
    u16(1),
    new Uint8Array(32),
    u16(24, 0xffff),
    box("avcC", o.avcC),
    color
      ? box(
          "colr",
          text("nclx"),
          u16(
            PRIMARIES[color.primaries ?? ""] ?? 2,
            TRANSFER[color.transfer ?? ""] ?? 2,
            SPACE[color.matrix ?? ""] ?? 2,
          ),
          Uint8Array.of(color.fullRange ? 128 : 0),
        )
      : new Uint8Array(0),
  );
  const moov = (dataOffset: number) =>
    box(
      "moov",
      box(
        "mvhd",
        u32(0, 0, 0, o.fps, n, 0x10000),
        u16(0x100, 0),
        u32(0, 0),
        MATRIX,
        new Uint8Array(24),
        u32(2),
      ),
      box(
        "trak",
        box(
          "tkhd",
          u32(3, 0, 0, 1, 0, n, 0, 0),
          u16(0, 0, 0, 0),
          MATRIX,
          u32(o.width * 65536, o.height * 65536),
        ),
        box(
          "mdia",
          box("mdhd", u32(0, 0, 0, o.fps, n), u16(0x55c4, 0)),
          box("hdlr", u32(0, 0), text("vide"), new Uint8Array(12), text("SWS\0")),
          box(
            "minf",
            box("vmhd", u32(1), new Uint8Array(8)),
            box("dinf", box("dref", u32(0, 1), box("url ", u32(1)))),
            box(
              "stbl",
              box("stsd", u32(0, 1), avc1),
              box("stts", u32(0, 1, n, 1)),
              offsets.some(Boolean)
                ? box("ctts", u32(0x1000000, n, ...offsets.flatMap((v) => [1, v])))
                : new Uint8Array(0),
              box("stss", u32(0, keys.length, ...keys)),
              box("stsc", u32(0, 1, 1, n, 1)),
              box("stsz", u32(0, 0, n, ...samples.map((s) => s.data.length))),
              box("stco", u32(0, 1, dataOffset)),
            ),
          ),
        ),
      ),
    );
  const ftyp = box("ftyp", text("isom"), u32(0x200), text("isomiso2avc1mp41"));
  const size = samples.reduce((a, s) => a + s.data.length, 0);
  const head = moov(ftyp.length + moov(0).length + 8);
  return new Blob(
    [ftyp, head, u32(size + 8), text("mdat"), ...samples.map((s) => s.data)] as BlobPart[],
    {
      type: "video/mp4",
    },
  );
}
