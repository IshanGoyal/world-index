"use strict";
const assert = require("node:assert/strict");
const { tourTarget, productionRequest, activeStops, rotation } = require("./tour-target.cjs");
assert.deepEqual(tourTarget(), { base: "http://127.0.0.1:8023/", production: false });
assert.deepEqual(tourTarget("production"), { base: "https://tabtourist.com/", production: true });
assert.throws(() => tourTarget("https://example.org"));
for (const path of [
  "/", "/src/player.js", "/data/catalog.js", "/assets/game.webp", "/world.svg",
  "/catalog.html#map", "/play/play.css", "/play/play.js", "/play/travel.js", "/play/art.js",
  "/play/art/runner.png", "/play/art/brand.webp", "/play/art/578a079f09ec.webp",
]) {
  assert(productionRequest("https://tabtourist.com" + path, "GET"));
  assert(!productionRequest("https://tabtourist.com" + path, "POST"));
}
assert(productionRequest("https://raw.githubusercontent.com/maker/game/ref/index.html", "GET"));
assert(productionRequest("https://cdn.jsdelivr.net/gh/maker/game@ref/index.html", "GET"));
for (const url of [
  "http://127.0.0.1:8023/", "https://tabtourist.com.example.org/", "https://preview.vercel.app/",
  "https://tabtourist.com/_vercel/insights/script.js", "https://tabtourist.com/_vercel/insights/event",
  "https://tabtourist.com/_vercel/speed-insights/script.js", "https://tabtourist.com/_vercel/insights/view",
  "https://cdn.jsdelivr.net.example.org/gh/maker/game@ref/index.html", "https://raw.githubusercontent.com/",
  "https://tabtourist.com/_vercel/speed-insights/vitals", "https://cdn.jsdelivr.net/npm/foo",
  "https://example.org/", "https://user@tabtourist.com/",
  "https://tabtourist.com/catalog.html/anything", "https://tabtourist.com/play/README.md",
  "https://tabtourist.com/play/art/unknown.webp", "https://tabtourist.com/play/other.js",
  "https://tabtourist.com/play/../_vercel/insights/script.js",
]) {
  assert(!productionRequest(url, "GET"));
  assert(!productionRequest(url, "POST"));
}
console.log("Production monitor target, sources and analytics exclusion passed.");

// Cover every possible start and pause configuration without controlling
// the browser's randomness or paying for repeat downloads.
const { lineup } = require("../src/player.js");
const controls = lineup.map(({ id, credit }) => ({ id, name: credit }));
for (let mask = 0; mask < 2 ** controls.length; mask++) {
  const candidates = lineup.map(({ id }, i) => ({ id, disabled: Boolean(mask & (1 << i)) }));
  const stops = activeStops(candidates, controls);
  const expected = controls.filter((_, i) => !candidates[i].disabled);
  assert.deepEqual(stops, expected);
  for (const [start, opening] of expected.entries()) {
    const order = rotation(stops, opening.name);
    assert.equal(order.length, expected.length);
    order.forEach((stop, i) => assert.equal(stop, expected[(i + start) % expected.length]));
  }
}
assert.throws(() => activeStops([], controls));
assert.throws(() => activeStops([lineup[0], lineup[0]], controls));
assert.throws(() => activeStops([{ id: "unknown" }], controls));
assert.throws(() => rotation(controls, "unreviewed"));
console.log("Tour order and paused-world coverage passed.");
