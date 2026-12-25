"use strict";

// Run with node tests/search.cjs. Fixtures are fictional and stay in memory.
const assert = require("node:assert/strict");
const { prepare, find } = require("../src/engine.js");

function fixture(id, name, place, fields = {}) {
  return {
    id,
    name,
    place,
    url: `https://worlds.example/${id}/`,
    modes: ["Walk"],
    ...fields,
  };
}

const visits = (n) => ({ "Neon Gamewall": { visits: n } });
const harbor = fixture("a", "Harbor Lantern", "Montréal", {
  country: "Canada",
  maker: "O’Dara Studio",
  terms: ["Quai des Étoiles"],
  modes: ["Cycle"],
  phone: "touch",
  multi: true,
  license: { spdx: "MIT" },
  repo: "https://code.example/odara/lantern",
  signals: visits(0),
});
const ferry = fixture("b", "Harbour Ferry", "Kyoto", {
  country: "Japan",
  modes: ["Sail"],
  phone: "desktop",
  terms: ["桜橋"],
});
const tram = fixture("c", "Copper Tram", "San Francisco", {
  country: "United States",
  modes: ["Train"],
  terms: ["Juniper Street"],
  summary: "Look for the harbor lantern after dark.",
  signals: visits(900),
});
const twins = ["e", "d"].map((id) =>
  fixture(id, "Pine Trail", "Kyoto", { country: "Japan", signals: visits(12) }),
);
const worlds = prepare([tram, ferry, harbor, ...twins]);
const search = (q, filters = {}, saved = new Set()) =>
  find(worlds, { q, sort: "relevance", dir: -1, ...filters }, saved);
const ids = (result) => result.rows.map((w) => w.id);

// A direct title hit outranks a popular world that only mentions the title.
assert.equal(search("Harbor Lantern").rows[0], harbor);
assert.equal(search("Harbor Lantern").correction, undefined);
assert.equal(search("harbor lantern", { sort: "visits" }).rows[0], tram);
for (const [q, expected] of [
  ["MONTREAL", harbor],
  ["quai des etoiles", harbor],
  ["O'Dara", harbor],
  ["S.F. subway", tram],
  ["Juniper St", tram],
  ["京都 boat", ferry],
  ["桜橋", ferry],
  ["find a bicycle in Montreal", harbor],
  ["co-op", harbor],
  ["Copper tra", tram],
  [tram.url, tram],
]) {
  assert.equal(search(q).rows[0], expected, q);
}
assert.deepEqual(ids(search("cop tram")), []); // Prefixes only on the last word.
assert.deepEqual(ids(search("Kyoto zzq908")), []);

// An exact match outside the requested scope must not block spelling recovery.
assert.equal(search("Montreal").correction, undefined);
assert.equal(search("Montreal lantenr").rows[0], harbor);
assert.match(search("Montreal lantenr").correction, /lantern/i);
assert.equal(search("harbor").rows[0], harbor);
const scoped = search("harbor", { country: "Japan" });
assert.deepEqual(ids(scoped), ["b"]);
assert.match(scoped.correction, /harbour/i);
assert.deepEqual(ids(search("Kyoto", { activity: "Sail", device: "desktop" })), ["b"]);
assert.deepEqual(ids(search("Kyoto", { device: "touch" })), []);
assert.deepEqual(ids(search("Kyoto", { saved: true }, new Set(["d"]))), ["d"]);
assert.deepEqual(ids(search("Montreal", { multiple: true })), ["a"]);
assert.deepEqual(ids(search("Kyoto", { multiple: true })), []);
for (const q of ["open source", "open-source", "opensource", "MIT"]) {
  assert.deepEqual(ids(search(q)), ["a"], q);
}
assert.deepEqual(ids(search("lantern", { openSource: true })), ["a"]);
assert.deepEqual(ids(search("Kyoto", { openSource: true })), []);

// Identical titles, makers and counts resolve by id regardless of input order.
const reversed = prepare([...worlds].reverse());
assert.deepEqual(ids(search("pine")), ["d", "e"]);
assert.deepEqual(ids(find(reversed, { q: "pine", sort: "relevance" })), ["d", "e"]);
for (const dir of [1, -1]) {
  const result = search("Kyoto", { sort: "visits", dir });
  assert.deepEqual(ids(result), ["d", "e", "b"]);
  assert.deepEqual(result.ranks, [1, 1, null]);
}
console.log("Search, spelling, filters and stable ranking passed on synthetic worlds.");
