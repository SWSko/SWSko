import { describe, expect, it } from "vitest";
import { deviceLabel, pushServiceLabel } from "./device-label";

describe("popis zariadenia pri odbere upozornení", () => {
  it("telefón s Androidom a Chrome", () => {
    expect(
      deviceLabel(
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      ),
    ).toBe("Android · Chrome");
  });

  it("Edge na Windows sa neoznačí ako Chrome", () => {
    expect(
      deviceLabel(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
      ),
    ).toBe("Windows · Edge");
  });

  it("iPhone so Safari a Firefox na Linuxe", () => {
    expect(
      deviceLabel(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      ),
    ).toBe("iPhone · Safari");
    expect(
      deviceLabel("Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0"),
    ).toBe("Linux · Firefox");
  });

  it("bez hlavičky popis nevymýšľa", () => {
    expect(deviceLabel("")).toBeNull();
    expect(deviceLabel(null)).toBeNull();
    expect(pushServiceLabel("https://fcm.googleapis.com/fcm/send/abc")).toContain("Chrome");
  });
});
