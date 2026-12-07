// Malý lokálny server: obslúži generátor og obrázkov a uloží výsledné JPG.
const http = require("http");
const fs = require("fs");
const path = require("path");

const PROJECT = path.resolve(__dirname, "../..");
const HERE = __dirname;
const OUT_SAMPLES = path.join(HERE, "out"); // náhľady mimo webu (nie sú v gite)
const OUT_PUBLIC = path.join(PROJECT, "public", "og");
fs.mkdirSync(OUT_SAMPLES, { recursive: true });

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".geojson": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg" };

function send(res, code, body, type = "text/plain") {
  res.writeHead(code, { "Content-Type": type, "Access-Control-Allow-Origin": "*" });
  res.end(body);
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (req.method === "POST" && url.pathname === "/save") {
      const name = (url.searchParams.get("name") || "").replace(/[^a-z0-9-]/g, "");
      const target = url.searchParams.get("target") === "public" ? OUT_PUBLIC : OUT_SAMPLES;
      if (!name) return send(res, 400, "name");
      const chunks = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => {
        fs.mkdirSync(target, { recursive: true });
        const buf = Buffer.concat(chunks);
        fs.writeFileSync(path.join(target, name + ".jpg"), buf);
        send(res, 200, String(buf.length));
      });
      return;
    }
    let file;
    if (url.pathname === "/" || url.pathname === "/og.html") file = path.join(HERE, "og.html");
    else if (url.pathname.startsWith("/public/")) file = path.join(PROJECT, "public", url.pathname.slice(8));
    else if (url.pathname.startsWith("/assets/")) file = path.join(PROJECT, "src", "assets", url.pathname.slice(8));
    else return send(res, 404, "not found");
    fs.readFile(decodeURIComponent(file), (err, data) => {
      if (err) return send(res, 404, "not found");
      send(res, 200, data, TYPES[path.extname(file)] || "application/octet-stream");
    });
  })
  .listen(Number(process.env.PORT) || 5199, () => console.log("og generator on http://localhost:5199"));
