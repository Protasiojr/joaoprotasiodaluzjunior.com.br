const fs = require("node:fs");
const path = require("node:path");

const publicUrl = "https://site-joaoprotasiojr.vercel.app";
const output = path.resolve(__dirname, "../.vercel/output");
const site = path.join(output, "static");
fs.mkdirSync(site, {recursive: true});
for (const file of ["index.html", "sitemap.xml", "robots.txt"]) {
  const text = fs.readFileSync(file, "utf8").replaceAll("https://joaoprotasiodaluzjunior.com.br/", publicUrl + "/");
  fs.writeFileSync(path.join(site, file), text);
}
for (const file of ["styles.css", "script.js", "site.webmanifest", "assets"]) {
  fs.cpSync(file, path.join(site, file), {recursive: true});
}

const routes = [
  {
    src: "/(.*)",
    headers: {
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()"
    },
    continue: true
  }
];
for (const rule of fs.readFileSync("_redirects", "utf8").split(/\r?\n/)) {
  if (!rule.startsWith("/")) continue;
  const [source, destination, status] = rule.trim().split(/\s+/);
  routes.push({src: source.replaceAll(".", "[.]"), status: Number(status), headers: {Location: destination}});
}
routes.push({src: "/", dest: "/index.html"}, {handle: "filesystem"});
fs.writeFileSync(path.join(output, "config.json"), JSON.stringify({version: 3, routes}, null, 2));
