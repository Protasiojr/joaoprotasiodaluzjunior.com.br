const fs = require("node:fs");
const path = require("node:path");
const destination = path.join("release", "zoom-infinito");
fs.mkdirSync(destination, { recursive:true });
for (const file of ["dist","server.cjs","ecosystem.config.js","vercel.json","README-PM2.md"]) {
  fs.cpSync(file, path.join(destination, file), { recursive:true });
}
fs.writeFileSync(path.join(destination, "package.json"),
  JSON.stringify({name:"zoom-infinito",private:true,type:"commonjs"}, null, 2) + "\n");
console.log("Pacote PM2 gerado em " + destination);
