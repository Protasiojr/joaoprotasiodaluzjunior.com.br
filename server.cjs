const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { gzipSync } = require("node:zlib");
const { createHash } = require("node:crypto");

const types = {
  ".html":"text/html; charset=utf-8", ".txt":"text/plain; charset=utf-8",
  ".xml":"application/xml; charset=utf-8", ".json":"application/json; charset=utf-8",
  ".webmanifest":"application/manifest+json", ".svg":"image/svg+xml",
  ".png":"image/png", ".jpg":"image/jpeg", ".ico":"image/x-icon",
  ".woff2":"font/woff2", ".md":"text/plain; charset=utf-8"
};

function createServer(directory = path.join(__dirname, "dist")) {
  const root = fs.realpathSync(directory);
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, "vercel.json"), "utf8"));
  const security = Object.fromEntries(config.headers[0].headers.map(h => [h.key, h.value]));
  const redirects = new Map(config.redirects.map(r => [r.source, r.destination]));
  const cache = new Map();
  function read(file) {
    if (!cache.has(file)) {
      const data = fs.readFileSync(file);
      const type = types[path.extname(file).toLowerCase()] || "application/octet-stream";
      const gzip = /^(text\/|application\/(xml|json)|image\/svg)/.test(type) ? gzipSync(data) : null;
      const etag = 'W/"' + createHash("sha256").update(data).digest("hex") + '"';
      cache.set(file, { data, gzip, type, etag });
    }
    return cache.get(file);
  }
  // Compress the main page once at startup.
  read(path.join(root, "index.html"));
  return http.createServer((req, res) => {
    for (const [key, value] of Object.entries(security)) res.setHeader(key, value);
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow:"GET, HEAD" }); res.end(); return;
    }
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
      if (pathname.includes("\\") || pathname.includes("\0")) throw Error("Invalid path");
    } catch {
      res.writeHead(400); res.end(); return;
    }
    const redirect = redirects.get(pathname.replace(/\/+$/, ""));
    if (redirect) {
      res.writeHead(301, { Location:redirect }); res.end(); return;
    }
    const file = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
    try {
      const resolved = fs.realpathSync(file);
      if (!resolved.startsWith(root + path.sep) || !fs.statSync(resolved).isFile()) throw Error("Not found");
      const item = read(resolved);
      res.setHeader("Content-Type", item.type);
      res.setHeader("ETag", item.etag);
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      if (item.gzip) res.setHeader("Vary", "Accept-Encoding");
      if (req.headers["if-none-match"] === item.etag) {
        res.writeHead(304); res.end(); return;
      }
      const acceptsGzip = (req.headers["accept-encoding"] || "").split(",").some(part => {
        const [coding, ...params] = part.trim().toLowerCase().split(";");
        return coding === "gzip" && !params.some(p => /^\s*q=0(?:\.0*)?\s*$/.test(p));
      });
      const body = item.gzip && acceptsGzip ? item.gzip : item.data;
      if (body === item.gzip) res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Content-Length", body.length);
      res.writeHead(200);
      res.end(req.method === "HEAD" ? undefined : body);
    } catch {
      res.writeHead(404); res.end();
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || "127.0.0.1";
  const server = createServer();
  server.listen(port, host, () => console.log("Zoom Infinito listening on " + host + ":" + server.address().port));
  for (const signal of ["SIGINT","SIGTERM"]) process.on(signal, () => server.close(() => process.exit(0)));
}
module.exports = { createServer };
