import { describe, expect, it } from "vitest";
import { ALADIN_LAYERS, DWD_ADMIN_MODELS, adminLayers, type AladinManifest } from "./aladin";
import {
  GUST_MAX_LAYER,
  addGustMax,
  gustClassifier,
  mergeGustFrame,
  periodStart,
} from "./gust-max";

const legend = [
  { v: 20, c: "#d0ebff" },
  { v: 30, c: "#a5d8ff" },
  { v: 90, c: "#ff6b6b" },
];
const px = (...classes: number[]) =>
  Uint8ClampedArray.from(
    classes.flatMap((c) => {
      if (!c) return [0, 0, 0, 0];
      const hex = legend[c - 1]!.c;
      return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(230);
    }),
  );
const manifest = {
  run_id: "x",
  run: "2026-12-31T06:00:00Z",
  layers: {
    naraz: { label: "Nárazy vetra", unit: "km/h", kind: "classes", hours: [0, 1, 2, 3, 6], legend },
  },
} as unknown as AladinManifest;

describe("najvyšší náraz vetra", () => {
  it("v bode ostane najsilnejší náraz, slabší ho neprepíše", () => {
    const classify = gustClassifier(legend);
    const max = new Uint8Array(3);
    const image = new Uint8ClampedArray(12);
    for (const frame of [px(1, 3, 0), px(2, 1, 0), px(1, 0, 0)])
      mergeGustFrame(frame, max, image, classify);
    expect([...max]).toEqual([2, 3, 0]);
    expect([...image]).toEqual([...px(2, 3, 0)]);
  });
  it("farbu zaokrúhlenú o jednotku priradí správnej triede", () => {
    const classify = gustClassifier(legend);
    expect(classify(207, 235, 254, 230)).toBe(1);
    expect(classify(254, 108, 107, 230)).toBe(3);
    expect(classify(0, 0, 0, 0)).toBe(0);
  });
  it("vrstva vynechá nultú hodinu a bez nárazov nevznikne", () => {
    expect(addGustMax(manifest, true).layers[GUST_MAX_LAYER]!.hours).toEqual([1, 2, 3, 6]);
    expect(addGustMax(manifest, false)).toBe(manifest);
    const none = { ...manifest, layers: {} };
    expect(addGustMax(none, true)).toBe(none);
  });
  it("obdobie začína koncom predošlej snímky", () => {
    expect(periodStart([1, 2, 3, 6], 1)).toBe(0);
    expect(periodStart([1, 2, 3, 6], 3)).toBe(2);
    expect(periodStart([1, 2, 3, 6], 6)).toBe(3);
  });
  it("ponúka sa len v administrácii", () => {
    expect(ALADIN_LAYERS.some((l) => l.id === GUST_MAX_LAYER)).toBe(false);
    const ids = adminLayers(ALADIN_LAYERS).map((l) => l.id);
    expect(ids.indexOf(GUST_MAX_LAYER)).toBe(ids.indexOf("naraz_iso") + 1);
    const d2 = DWD_ADMIN_MODELS.find((m) => m.id === "icon-d2")!;
    expect(d2.layers.some((l) => l.id === GUST_MAX_LAYER)).toBe(true);
  });
});
