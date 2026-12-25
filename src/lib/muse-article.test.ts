import { describe, expect, it } from "vitest";
import {
  articleIdForPost,
  cleanText,
  fbPostKey,
  imageType,
  isFbImageUrl,
  museArticleSchema,
  museStatus,
} from "./muse-article";
import { tokenMatches } from "./upload-token.server";

describe("Muse – aktuality z Facebooku", () => {
  it("rozpozná ten istý príspevok aj so sledovacími parametrami", () => {
    const a = fbPostKey("https://www.facebook.com/severeweatherslovakia/posts/pfbid02abcDEF");
    expect(a).toBe("pfbid02abcDEF");
    expect(fbPostKey("https://m.facebook.com/x/posts/pfbid02abcDEF/?__tn__=R&ref=1")).toBe(a);
    expect(fbPostKey("https://www.facebook.com/permalink.php?story_fbid=123456&id=9")).toBe(
      "123456",
    );
    expect(fbPostKey("https://www.facebook.com/photo.php?fbid=777888")).toBe("777888");
  });
  it("odmietne iné adresy a samotnú stránku", () => {
    for (const u of [
      "https://evilfacebook.com/a/posts/12345",
      "https://facebook.com.evil.sk/a/posts/12345",
      "http://facebook.com/a/posts/12345",
      "https://www.facebook.com/severeweatherslovakia",
      "nezmysel",
    ])
      expect(fbPostKey(u), u).toBeNull();
  });
  it("obrázok len z fbcdn.net", () => {
    expect(isFbImageUrl("https://scontent-vie1-1.xx.fbcdn.net/v/a.jpg?x=1")).toBe(true);
    for (const u of [
      "http://a.fbcdn.net/a.jpg",
      "https://a.fbcdn.net:8443/a.jpg",
      "https://a.fbcdn.net.evil.sk/a.jpg",
      "https://evil.sk/?a.fbcdn.net",
      "http://169.254.169.254/",
    ])
      expect(isFbImageUrl(u), u).toBe(false);
  });
  it("typ obrázka podľa obsahu", () => {
    expect(imageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe("jpg");
    expect(imageType(new TextEncoder().encode("<svg onload=1>"))).toBeNull();
  });
  it("vyčistí text a zachová odseky aj porovnania", () => {
    expect(cleanText("# Vietor\r\n\r\n\r\n**Silný** <b>vietor</b>\n![x](https://a.sk/b.png)")).toBe(
      "Vietor\n\nSilný vietor",
    );
    expect(cleanText("teplota < 5 °C a > 0 °C")).toBe("teplota < 5 °C a > 0 °C");
  });
  it("skontroluje vstup", () => {
    const ok = {
      title: "Silný vietor na horách",
      content: "V noci zosilnie vietor. ".repeat(8),
      facebook_url: "https://www.facebook.com/x/posts/12345",
    };
    expect(museArticleSchema.safeParse(ok).success).toBe(true);
    expect(museArticleSchema.safeParse({ ...ok, content: "krátke" }).success).toBe(false);
    expect(
      museArticleSchema.safeParse({ ...ok, facebook_url: "https://a.sk/b/12345" }).success,
    ).toBe(false);
  });
  it("ID je stále a v tvare UUID", async () => {
    const id = await articleIdForPost("12345");
    expect(id).toBe(await articleIdForPost("12345"));
    expect(id).not.toBe(await articleIdForPost("12346"));
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
  it("zverejňuje len pri výslovnom nastavení", () => {
    expect(museStatus(undefined)).toBe("draft");
    expect(museStatus("true")).toBe("draft");
    expect(museStatus("1")).toBe("published");
  });
  it("kľúč v oboch hlavičkách, bez nastaveného kľúča nikdy", () => {
    const key = "k".repeat(40);
    const req = (h: Record<string, string>) => new Request("https://swsko.sk", { headers: h });
    expect(tokenMatches(req({ authorization: `Bearer ${key}` }), key)).toBe(true);
    expect(tokenMatches(req({ "x-api-key": key }), key)).toBe(true);
    expect(tokenMatches(req({ "x-api-key": "x".repeat(40) }), key)).toBe(false);
    expect(tokenMatches(req({}), undefined)).toBe(false);
    expect(tokenMatches(req({ "x-api-key": "" }), "")).toBe(false);
  });
});
