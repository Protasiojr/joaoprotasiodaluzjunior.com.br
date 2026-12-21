// Exporta uma cópia portátil sem caminhos relativos. O site normal continua
// usando arquivos separados para aproveitar o cache das imagens e das fontes.
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(file, "utf8");
const types = {webp:"image/webp",svg:"image/svg+xml",png:"image/png",ico:"image/x-icon",woff2:"font/woff2"};
function inline(file) {
  const type = types[path.extname(file).slice(1)];
  if (!type) throw new Error(file);
  return "data:" + type + ";base64," + fs.readFileSync(file).toString("base64");
}

const css = read("styles.css").replace(/url\("(assets\/[^"]+)"\)/g, (_,file) => 'url("' + inline(file) + '")');
const scripts = ["script.js","assets/js/effects.js"].map(file =>
  "<script>" + read(file).replace(/<\/script/gi, "<\\/script") + "</script>"
).join("\n");

const result = read("index.html")
  .replace('<html lang="pt-BR"', '<html data-animated-preview lang="pt-BR"')
  .replace(/<link rel="manifest"[^>]*>/, "")
  .replace(/<link rel="preload"[^>]*>/, "")
  .replace(/<link rel="stylesheet"[^>]*>/, () => "<style>\n" + css + "</style>")
  .replace(/<script src="[^"]+"[^>]*><\/script>/g, "")
  .replace(/(src|href)="(assets\/[^"]+)"/g, (_,key,file) => key+'="'+inline(file)+'"')
  .replace("</body>", () => scripts + "\n</body>");
fs.writeFileSync("Joao-Protasio-Animado.html", result);
fs.writeFileSync("Joao-Protasio-8K.html", result.replace("<html data-animated-preview", '<html data-quality="8k" data-animated-preview'));

