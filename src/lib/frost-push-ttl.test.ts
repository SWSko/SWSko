import { describe, expect, it, vi } from "vitest";

vi.mock("./shmu-current.server", () => ({ fetchShmuRowsWindow: vi.fn() }));
vi.mock("./lightning.server", () => ({ loadDistricts: vi.fn(), resolveOkres: vi.fn() }));

import { FROST_PUSH_TTL, frostPushText } from "./frost-push.server";

describe("upozornenie na mráz", () => {
  it("push služba ho drží 3 hodiny", () => {
    expect(FROST_PUSH_TTL).toBe(3 * 60 * 60);
  });
  it("uvedie teplotu pri zemi aj vo vzduchu", () => {
    const t = frostPushText("Piešťany", "Piešťany", 0.1, 2.8);
    expect(t.title).toBe("Hrozí prízemný mráz – okres Piešťany");
    expect(t.body).toContain("Pri zemi 0,1 °C, vo vzduchu 2,8 °C (stanica Piešťany).");
  });
  it("mráz aj vo vzduchu a chýbajúca teplota vzduchu", () => {
    const t = frostPushText("Poprad", "Poprad", -4.1, -0.1);
    expect(t.title).toBe("Mráz – okres Poprad");
    expect(t.body).toContain("Pri zemi −4,1 °C, vo vzduchu −0,1 °C");
    expect(frostPushText("Poprad", "Poprad", 0.2, null).body).toContain(
      "Pri zemi 0,2 °C (stanica Poprad).",
    );
  });
});
