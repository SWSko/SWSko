import { describe, expect, it } from "vitest";
import { withSecurityHeaders } from "./security-headers";

const page = (path: string, type = "text/html; charset=utf-8") =>
  withSecurityHeaders(
    new Request(`https://swsko.sk${path}`),
    new Response("x", { status: 404, headers: { "content-type": type, "x-a": "1" } }),
  );

describe("withSecurityHeaders", () => {
  it("zakáže vloženie stránky, widget radaru nechá vložiteľný", () => {
    expect(page("/radar").headers.get("content-security-policy")).toContain("frame-ancestors");
    expect(page("/widget/radar").headers.get("content-security-policy")).not.toContain(
      "frame-ancestors",
    );
  });
  it("zachová stav a hlavičky, dát sa netýka", () => {
    const res = page("/radar");
    expect([res.status, res.headers.get("x-a")]).toEqual([404, "1"]);
    expect(page("/api", "application/json").headers.has("content-security-policy")).toBe(false);
  });
});
