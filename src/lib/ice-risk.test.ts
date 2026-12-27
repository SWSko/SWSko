import { describe, expect, it } from "vitest";
import {
  ICE_TRIGGER_JAV,
  iceRiskReason,
  nearestStation,
  parseRiskNote,
  withIceRisks,
} from "./ice-risk";
import { EMPTY_DISTRICT_WARNINGS, levelLabels, type DistrictWarnings } from "./district-warnings";
import { AUTO_ONLY_JAV_TYPES, JAV_TYPES } from "./jav-style";
import type { StationReading } from "./station-types";

const NOW = Date.parse("2026-12-27T08:00:00Z");
const st = (p: Partial<StationReading>): StationReading => ({
  id: "1",
  name: "Sliač",
  temp: -1.2,
  obsTime: new Date(NOW - 5 * 60_000).toISOString(),
  lat: 48.65,
  lon: 19.15,
  source: "SHMÚ",
  ...p,
});
const risk = {
  okres: "Zvolen",
  reason: "hlásené mrholenie a −1,2 °C na stanici Sliač",
  until: "2026-12-27T11:00:00Z",
};

describe("riziko poľadovice z mrholenia a dažďa", () => {
  it("mrholenie sa dá nahlásiť, riziko dopĺňa len systém", () => {
    expect(JAV_TYPES).toContain("Mrholenie");
    expect(JAV_TYPES).not.toContain("Riziko poľadovice");
    expect(AUTO_ONLY_JAV_TYPES).toContain("Riziko poľadovice");
  });
  it("rozhoduje najbližšia stanica mimo hrebeňov s čerstvým meraním", () => {
    const far = st({ name: "Vzdialená", lat: 48.8, temp: 3 });
    const peak = st({ name: "Chopok", lat: 48.601, lon: 19.1, temp: -9 });
    const old = st({ name: "Stará", lat: 48.6, lon: 19.1, obsTime: "2026-12-27T06:00:00Z" });
    expect(nearestStation(48.6, 19.1, [far, peak, old, st({})], NOW)?.name).toBe("Sliač");
    expect(nearestStation(49.4, 22.0, [st({})], NOW)).toBeNull();
  });
  it("varuje len pod nulou", () => {
    expect(iceRiskReason("Mrholenie", st({}))).toBe(risk.reason);
    expect(iceRiskReason("Mrholenie", st({ temp: 0 }))).toBeNull();
    expect(iceRiskReason("Dážď", st({ temp: 1.5 }))).toBeNull();
    expect(iceRiskReason("Dážď", null)).toBeNull();
  });
  it("dážď spúšťa riziko rovnako, sneženie nie", () => {
    expect(iceRiskReason("Dážď", st({}))).toBe("hlásený dážď a −1,2 °C na stanici Sliač");
    expect(iceRiskReason("Sneženie", st({}))).toBeNull();
    for (const jav of ICE_TRIGGER_JAV) expect(JAV_TYPES).toContain(jav);
  });
  it("mrznúci a zmrznutý dážď varujú aj tesne nad nulou, nie pri omyle v teple", () => {
    expect(iceRiskReason("Mrznúci dážď", st({}))).toBe(
      "hlásený mrznúci dážď a −1,2 °C na stanici Sliač",
    );
    expect(iceRiskReason("Zmrznutý dážď", st({ temp: 0.8 }))).toBe(
      "hlásený zmrznutý dážď a 0,8 °C na stanici Sliač",
    );
    expect(iceRiskReason("Mrznúci dážď", st({ temp: 2 }))).not.toBeNull();
    expect(iceRiskReason("Mrznúci dážď", st({ temp: 2.1 }))).toBeNull();
    expect(iceRiskReason("Mrznúci dážď", null)).toBeNull();
  });
  it("bez ručných upozornení vytvorí vlastnú vrstvu pre celý okres", () => {
    const w = withIceRisks(null, [risk])!;
    expect(w.published).toBe(true);
    expect(w.layers.poladovica!.districts).toEqual({ Zvolen: 1 });
    expect(w.layers.poladovica!.notes!["Zvolen"]).toContain("platí do 12:00");
    expect(parseRiskNote(w.layers.poladovica!.notes!["Zvolen"]!)).toEqual({
      reason: "Hlásené mrholenie a −1,2 °C na stanici Sliač",
      until: "12:00",
    });
    expect(parseRiskNote("na horách")).toBeNull();
    expect(withIceRisks(null, [])).toBeNull();
  });
  it("ručne označený okres nezmení, k ostatným pridá stupeň navyše", () => {
    const manual: DistrictWarnings = {
      ...EMPTY_DISTRICT_WARNINGS,
      published: true,
      layers: { poladovica: { labels: ["Miestami", "Rozsiahla"], districts: { Zvolen: 2 } } },
    };
    expect(withIceRisks(manual, [risk])).toBe(manual);
    const layer = withIceRisks(manual, [{ ...risk, okres: "Detva" }])!.layers.poladovica!;
    expect(layer.districts).toEqual({ Zvolen: 2, Detva: 3 });
    expect(levelLabels("poladovica", layer)[2]).toBe("Riziko (automaticky)");
    expect(layer.colors).toHaveLength(3);
  });
});
