"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const { checkAvailability } = require("./availability.cjs");
const home = "https://tabtourist.com/";
const player = home + "src/player.js";
const html = readFileSync(require.resolve("../index.html"), "utf8");
const js = readFileSync(require.resolve("../src/player.js"), "utf8");

function run(...responses) {
  const urls = [], waits = [];
  const result = checkAvailability(async (url, options) => {
    urls.push(url);
    assert.equal(options.method, "GET");
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "manual");
    assert(options.signal instanceof AbortSignal);
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return next;
  }, async (ms) => waits.push(ms));
  return { urls, waits, result };
}
const page = () => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
const script = () => new Response(js, { headers: { "content-type": "application/javascript" } });

test("only the real homepage HTML and player JS are requested", async () => {
  const { urls, waits, result } = run(page(), script());
  assert.deepEqual(await result, { retried: false });
  assert.deepEqual(urls, [home, player]);
  assert.deepEqual(waits, []);
});

test("a transient network or server error retries only the failed resource", async () => {
  for (const failure of [new Error("network down"), new Response(null, { status: 503 })]) {
    const { urls, waits, result } = run(page(), failure, script());
    assert.deepEqual(await result, { retried: true });
    assert.deepEqual(urls, [home, player, player]);
    assert.deepEqual(waits, [6000]);
  }
});

test("blocked probes fail immediately without another request", async () => {
  for (const response of [
    ...[401, 403, 429].map((status) => new Response(null, { status })),
    new Response(html, { headers: { "x-vercel-mitigated": "challenge", "content-type": "text/html" } }),
    new Response("<title>Vercel Security Checkpoint</title>"),
  ]) {
    const { urls, waits, result } = run(response);
    await assert.rejects(result, /Blocked probe/);
    assert.deepEqual(urls, [home]);
    assert.deepEqual(waits, []);
  }
});

test("redirects, wrong MIME, missing markers and permanent errors fail after one retry", async () => {
  for (const bad of [
    () => Response.redirect("https://example.org/"),
    () => new Response(js, { headers: { "content-type": "text/html" } }),
    () => new Response("wrong body", { headers: { "content-type": "text/javascript" } }),
    () => new Response("private", { status: 500 }),
    () => new Error("private"),
  ]) {
    const { urls, waits, result } = run(page(), bad(), bad());
    await assert.rejects(result, (error) =>
      error.message.includes("/src/player.js") && !error.message.includes("private"));
    assert.deepEqual(urls, [home, player, player]);
    assert.deepEqual(waits, [6000]);
  }
});
