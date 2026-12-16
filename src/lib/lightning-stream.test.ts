import { describe, expect, it } from "vitest";
import { blitzDecode, parseLightningMessage } from "./lightning-stream";

function encode(text: string): string {
  const dictionary = new Map<string, number>();
  const output: number[] = [];
  let word = text[0];
  let next = 256;
  for (const char of text.slice(1)) {
    if (dictionary.has(word + char)) word += char;
    else {
      output.push(word.length > 1 ? (dictionary.get(word) ?? 0) : word.charCodeAt(0));
      dictionary.set(word + char, next++);
      word = char;
    }
  }
  output.push(word.length > 1 ? (dictionary.get(word) ?? 0) : word.charCodeAt(0));
  return String.fromCharCode(...output);
}

describe("Blitzortung coordinates", () => {
  it("applies latitude and longitude corrections before Slovakia bounds filtering", () => {
    const raw = encode(
      JSON.stringify({
        time: 1794988452170057000,
        lat: 48.439879,
        lon: 8.173138,
        latc: 0,
        lonc: 10,
      }),
    );
    expect(parseLightningMessage(raw)).toEqual({
      time: 1794988452170,
      lat: 48.439879,
      lon: 18.173138,
    });
  });
  it("applies negative latitude corrections too", () => {
    const raw = encode(
      JSON.stringify({ time: 1794988452170057000, lat: 58.439879, lon: 18.173138, latc: -10 }),
    );
    expect(parseLightningMessage(raw)?.lat).toBeCloseTo(48.439879, 6);
  });
  it("preserves uncorrected strikes and nanosecond observation times", () => {
    const raw = encode(
      JSON.stringify({ time: 1794988452170057000, lat: 48.439879, lon: 18.173138 }),
    );
    expect(parseLightningMessage(raw)).toEqual({
      time: 1794988452170,
      lat: 48.439879,
      lon: 18.173138,
    });
  });
  it("rejects status messages and malformed coordinates instead of inventing a strike", () => {
    expect(parseLightningMessage(encode(JSON.stringify({ timeout: 1 })))).toBeNull();
    expect(
      parseLightningMessage(encode(JSON.stringify({ time: 1000000, lat: 48, lon: 18, latc: 100 }))),
    ).toBeNull();
    expect(parseLightningMessage("bad frame")).toBeNull();
    expect(blitzDecode("")).toBe("");
  });
});
