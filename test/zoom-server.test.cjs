const test = require("node:test");
const assert = require("node:assert/strict");
const { createServer } = require("../server.cjs");

test("servidor entrega o build, arquivos e redirecionamentos", async t => {
  const server = createServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = "http://127.0.0.1:" + server.address().port;
  const home = await fetch(base);
  assert.equal(home.status, 200);
  assert.equal(home.headers.get("x-content-type-options"), "nosniff");
  assert.match(await home.text(), /zoom-slot/);
  const cached = await fetch(base, { headers: { "If-None-Match": home.headers.get("etag") } });
  assert.equal(cached.status, 304);
  const manifest = await fetch(base + "/site.webmanifest", { method:"HEAD" });
  assert.equal(manifest.status, 200);
  assert.equal(await manifest.text(), "");
  const redirect = await fetch(base + "/servicos/", { redirect:"manual" });
  assert.equal(redirect.status, 301);
  assert.equal(redirect.headers.get("location"), "/#servicos");
  assert.equal((await fetch(base + "/server.cjs")).status, 404);
  assert.equal((await fetch(base, { method:"POST" })).status, 405);
});
