import { expect, it } from "vitest";
import { cleanText } from "./clean-text";

it("vyčistí text a zachová odseky aj porovnania", () => {
  expect(cleanText("# Vietor\r\n\r\n\r\n**Silný** <b>vietor</b>\n![x](https://a.sk/b.png)")).toBe(
    "Vietor\n\nSilný vietor",
  );
  expect(cleanText("teplota < 5 °C a > 0 °C")).toBe("teplota < 5 °C a > 0 °C");
});
