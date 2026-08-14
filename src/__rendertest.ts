import { renderTempWindowPng } from "@/lib/temp-window-image.server";
const stations = [
  { id:"a", name:"Hurbanovo", lat:47.87, lon:18.19, temp:31.4, time:new Date().toISOString() },
  { id:"b", name:"Poprad", lat:49.06, lon:20.30, temp:22.1, time:new Date().toISOString() },
  { id:"c", name:"Košice", lat:48.72, lon:21.26, temp:29.8, time:new Date().toISOString() },
  { id:"d", name:"Lomnický štít", lat:49.19, lon:20.21, temp:8.3, time:new Date().toISOString() },
];
const png = await renderTempWindowPng(
  { mode:"day", from:new Date(Date.now()-54000000).toISOString(), to:new Date().toISOString(), stations },
  "http://localhost:8080",
);
await Bun.write("/tmp/browser/max.png", png);
console.log("bytes", png.length);
