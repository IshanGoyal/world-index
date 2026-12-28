"use strict";
const assert = require("node:assert/strict");
const { tourTarget, productionRequest, activeStops, tourPlan, recoveryState, rotation } = require("./tour-target.cjs");
const { sample, report } = require("./monitor.cjs");
assert.deepEqual(tourTarget(), { base: "http://127.0.0.1:8023/", production: false });
assert.deepEqual(tourTarget("production"), { base: "https://tabtourist.com/", production: true });
assert.throws(() => tourTarget("https://example.org"));
for (const path of [
  "/", "/src/player.js", "/data/catalog.js", "/assets/game.webp", "/world.svg",
  "/catalog.html#map", "/play/play.css", "/play/play.js", "/play/travel.js", "/play/art.js",
  "/play/art/runner.png", "/play/art/brand.webp", "/play/art/578a079f09ec.webp",
  "/api/world-health", "/api/trending", "/api/x-views", "/api/renewals", "/_worlds/6fb25fae002d92324003d0fbf0304790a2542da2.bin",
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
  "https://tabtourist.com/api/x-views?test=1", "https://tabtourist.com/api/world-health?test=1", "https://tabtourist.com/api/world-health/reset",
  "https://tabtourist.com/_worlds/unknown.bin", "https://tabtourist.com/_worlds/" + "f".repeat(40) + ".js",
  "https://tabtourist.com/_worlds/" + "g".repeat(40) + ".bin",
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

const roster = [{ id: "first" }, { id: "second" }, { id: "retired", disabled: true }];
const tests = [{ id: "first", name: "One" }, { id: "second", name: "Two" }];
assert.deepEqual(tourPlan(roster, tests, ["retired", "second", "unknown", "second"]), {
  reviewed: tests, stops: tests.slice(0, 1), excluded: ["second"], recovery: ["second"],
});
assert.deepEqual(tourPlan(roster, tests, ["second", "first"]), {
  reviewed: tests, stops: [], excluded: ["first", "second"], recovery: ["first", "second"],
});
assert.throws(() => tourPlan(roster, tests, "first"));
assert.throws(() => tourPlan(roster, [], ["first", "second"]));
assert.deepEqual(tourPlan(roster, tests, ["first", "second"], ["first"]).recovery, ["second"]);
assert.throws(() => tourPlan(roster, tests, [], ["second"]));
const health = { paused: ["first", "second"], manual: ["first"] };
assert.deepEqual(recoveryState(health, "second"), { paused: ["first"], manual: ["first"] });
assert.deepEqual(health.paused, ["first", "second"]);
assert.throws(() => recoveryState(health, "first"));
assert.throws(() => recoveryState({ paused: health.paused }, "second"));

const timing = { id: "first", path: "primed", total: 2000, graphics: -1, download: 3.2, secret: "private" };
const fast = sample(tests[0], "next", 3800, timing, "passed");
assert.equal(fast.slow, true, "exactly 2 seconds misses the target");
assert.equal(sample(tests[0],"next",3000,{...timing,total:1999.9},"passed").slow,false);
assert.equal(sample(tests[0],"next",3000,{...timing,path:"cold"},"passed").slow,true);
assert.equal(sample(tests[0],"next",2000,null,"passed").slow,true);
assert.equal(fast.graphicsMs, null);
assert.equal(fast.downloadMs, 3);
const slow = sample(tests[0], "next", 4000, { ...timing, total: 2001 }, "passed");
assert.equal(slow.slow, true);
const stale = sample(tests[1], "recovery", 16001, timing, "input_failed");
assert.equal(stale.playerMs, null);
assert.equal(stale.slow, true);
const invalid = sample(tests[0], "first", null, { ...timing, path: "::error::unexpected" }, "launch_failed");
assert.equal(invalid.path, "unknown");
assert.equal(invalid.controlsMs, null);
const output = report("touch", [invalid, slow, stale], false, ["second"]);
assert.doesNotMatch(JSON.stringify(output), /private|unexpected/);
assert.match(output.markdown, /One \| next \| primed/);
assert.match(output.markdown, /Tour failed/);
assert.match(output.markdown, /input_failed/);
assert.equal(output.data.rows.length, 3);
assert.equal(output.data.passed, false);
assert.equal(output.data.current, false);
assert.equal(report("desktop", [fast], true, [], true).data.current, true);
console.log("Synthetic launch timing, recovery and summary checks passed.");
