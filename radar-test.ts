import { renderRadarMapPng } from "@/lib/radar-image.server";
const t = Date.now();
const r = await renderRadarMapPng("https://swsko.sk");
console.log("radarTime", r.radarTime, "bytes", r.png.length, "ms", Date.now() - t);
await Bun.write("/tmp/radar.png", r.png);
