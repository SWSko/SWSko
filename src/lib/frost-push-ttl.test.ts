import { describe, expect, it, vi } from "vitest";

vi.mock("./shmu-current.server", () => ({ fetchShmuRowsWindow: vi.fn() }));
vi.mock("./lightning.server", () => ({ loadDistricts: vi.fn(), resolveOkres: vi.fn() }));

import { FROST_PUSH_TTL } from "./frost-push.server";

describe("upozornenie na mráz", () => {
  it("push služba ho drží 3 hodiny", () => {
    expect(FROST_PUSH_TTL).toBe(3 * 60 * 60);
  });
});
