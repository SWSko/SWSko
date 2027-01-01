import { describe, expect, it } from "vitest";
import { labelWidth, placeLabels, type Ring } from "./neighbor-labels";

const box = (x0: number, y0: number, x1: number, y1: number): Ring => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
const size = { w: 1000, h: 500 };

describe("placeLabels", () => {
  it("názov umiestni celý do štátu a mimo okrajov aj domácej krajiny", () => {
    const home = box(300, 150, 700, 350);
    const [l] = placeLabels(
      [{ name: "Poľsko", rings: [box(0, -200, 1000, 140)] }],
      [home],
      size,
      14,
    );
    const hw = labelWidth("Poľsko", 14) / 2;
    expect(l!.y).toBeLessThan(140);
    expect(l!.y).toBeGreaterThan(20);
    expect(l!.x - hw).toBeGreaterThan(20);
    expect(l!.x + hw).toBeLessThan(980);
  });

  it("vynechá štát, kam sa názov nevojde alebo ktorý nevidno", () => {
    const shapes = [
      { name: "Ukrajina", rings: [box(970, 0, 1400, 500)] },
      { name: "Taliansko", rings: [box(-900, 0, -100, 500)] },
    ];
    expect(placeLabels(shapes, [], size, 14)).toEqual([]);
  });

  it("neprekryje tlačidlá v ľavých rohoch", () => {
    const corner = [{ name: "Česko", rings: [box(0, 0, 130, 80)] }];
    expect(placeLabels(corner, [], size, 14)).toEqual([]);
  });
});
