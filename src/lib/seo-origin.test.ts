import { expect, it } from "vitest";
import { SEO_ORIGIN } from "./seo-origin";

it("uses the public domain for sitemap and crawler URLs", () => {
  expect(`${SEO_ORIGIN}/sitemap.xml`).toBe("https://swsko.sk/sitemap.xml");
  expect(new URL("/pocasie", SEO_ORIGIN).href).toBe("https://swsko.sk/pocasie");
});
