"use strict";
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const E = require("../src/engine.js");

const source = readFileSync(require.resolve("../data/catalog.js"), "utf8");
const { date, worlds } = JSON.parse(source.split("const catalog = ")[1].trim().replace(/;$/, ""));
const provider = "Neon Gamewall";
const sources = new Set();

// Compare observations with the published snapshot, independent of the test runner's clock.
assert.equal(new Date(date).toISOString().slice(0, 10), date);
for (const world of worlds) {
  const signal = world.signals?.[provider];
  if (signal == null) continue;
  assert.equal(signal.provider, provider, world.name);
  assert.equal(signal.asOf, date, world.name);
  assert.match(signal.source, /^https:\/\/neongamewall\.com\/game\/[a-z0-9-]+$/);
  assert(world.sources.includes(signal.source), world.name);
  assert(!sources.has(signal.source), signal.source);
  sources.add(signal.source);
  for (const value of [signal.visits, signal.visitsToday])
    assert(Number.isSafeInteger(value) && value >= 0, world.name);
  assert(signal.visitsToday <= signal.visits, world.name);
}
assert.equal(sources.size, 24);

const leaders = {
  visits: [
    ["Swingverse", 7850],
    ["Sete Colinas", 5739],
    ["Teleoperator", 5172],
    ["Bike Around NYC", 2592],
    ["Covert Ornithological Operations", 983],
  ],
  daily: [
    ["Swingverse", 1190],
    ["Bike Around NYC", 250],
    ["Muterin Jakarta", 181],
    ["Fuji Drift", 137],
    ["Ride Around SF", 81],
  ],
};
for (const sort of ["visits", "daily"]) {
  const field = sort === "visits" ? "visits" : "visitsToday";
  const { rows, ranks, ranked } = E.find(worlds, { sort });
  assert.equal(ranked, sources.size);
  assert.deepEqual(
    rows.slice(0, 5).map((w) => [w.name, E.value(w, sort)]),
    leaders[sort],
  );
  for (const [i, world] of rows.entries()) {
    const count = world.signals?.[provider]?.[field];
    assert.equal(E.value(world, sort), count, world.name);
    assert.equal(ranks[i] == null, count == null, world.name);
  }
  for (const [filter, coverage] of [
    [{ openSource: true }, 9],
    [{ multiple: true }, 8],
    [{ device: "touch" }, 13],
  ]) {
    const subset = E.find(worlds, { sort, measured: true, ...filter });
    assert.equal(subset.rows.length, coverage);
    assert.equal(subset.ranked, coverage);
    assert.equal(subset.ranks[0], 1);
  }
}

// A provider can report zero. Other providers' plays cannot fill a missing click count.
const sample = [0, 4, 4, undefined].map((count, i) => ({
  id: String(i),
  name: "Sample " + i,
  place: "Sample",
  modes: [],
  signals:
    count == null
      ? { VibeGameBox: { plays: 900 } }
      : { [provider]: { visits: count, visitsToday: count, asOf: date } },
}));
for (const sort of ["visits", "daily"]) {
  assert.deepEqual(E.find(sample, { sort }).ranks, [1, 1, 3, null]);
  assert.deepEqual(E.find(sample, { sort, dir: 1 }).ranks, [1, 2, 2, null]);
  assert.deepEqual(E.find(sample, { sort, measured: true }).ranks, [1, 1, 3]);
  const saved = E.find(sample, { sort, saved: true }, new Set(["0", "1", "3"]));
  assert.deepEqual(saved.ranks, [1, 2, null]);
}
console.log("Visit sources, daily snapshot, coverage and ties passed.");
