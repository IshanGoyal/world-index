"use strict";
const assert = require("node:assert/strict");
const {test} = require("node:test");
const {screen, summarize, load} = require("../scripts/eligibility.cjs");

test("every catalog and priority title has an accountable screening outcome", () => {
  const [data, ledger, priority] = load();
  const rows = screen(data, ledger, priority);
  const result = summarize(rows);
  assert.equal(result.active + result.paused, data.inventory.length);
  assert.equal(result.worlds, data.worlds.length);
  assert.equal(result.unscreened, 0, "refresh the source and frame ledger before shipping");
  assert.equal(result.priority, priority.length);
  for (const r of rows) {
    if (r.disposition === "external") assert(!r.revision && r.assets.length);
    if (r.priority && r.repo) assert(r.evidence || r.revision, r.id);
  }
});

test("artwork, source visibility and a successful frame cannot authorize a build", () => {
  const [data, ledger, priority] = structuredClone(load());
  const target = priority.find(p => !data.lineup.some(g => g.id === p.id));
  const w = data.worlds.find(w => w.id === target.id);
  ledger.frames[w.id][1] = "Graphics observed";
  w.imageSource = w.url;
  const row = screen(data, ledger, priority).find(r => r.id === w.id);
  assert.equal(row.disposition, "external");
  assert.equal(row.revision, undefined);
});

test("drift invalidates candidate evidence and a changed active pin blocks promotion", () => {
  const [data, ledger, priority] = structuredClone(load());
  const w = data.worlds.find(w => w.id === priority[0].id);
  w.phone = "different";
  assert.throws(() => screen(data, ledger, priority), /changed priority/);
  const [d, r, p] = structuredClone(load());
  r.pins[d.inventory[0].id] = "0".repeat(40);
  assert.throws(() => screen(d, r, p), /changed active revision/);
});

test("a reviewed but disabled title remains paused", () => {
  const [data, ledger, priority] = structuredClone(load());
  const game = data.lineup[0];
  game.disabled = true;
  assert.equal(screen(data, ledger, priority).find(r => r.id === game.id).disposition, "paused");
});

test("qualified entries need play evidence, review coverage and an asset decision", () => {
  const [d, ledger, probes] = structuredClone(load());
  const id = Object.keys(ledger.qualified).find(k => !ledger.assets[k]);
  delete ledger.qualified[id].gap;
  assert.throws(() => screen(d, ledger, probes), /missing disposition/);
  const [data, r, focus] = structuredClone(load());
  const first = Object.keys(r.qualified)[0];
  delete r.play[first];
  assert.throws(() => screen(data, r, focus), /quality evidence/);
  assert.throws(() => screen(d, load()[1], focus.filter(w => w.id !== id)), /priority check/);
});

test("a new frame observation keeps its date separate from the historical review", () => {
  const [data, ledger, priority] = structuredClone(load());
  const sample = data.worlds.find(w => w.name === "Fall Line");
  const row = screen(data, ledger, priority).find(r => r.id === sample.id);
  assert.equal(row.frameDate, "2026-12-27");
  assert.equal(row.disposition, "external");
  assert(!row.revision);
  ledger.frames[sample.id][2] = "2026-02-30";
  assert.throws(() => screen(data, ledger, priority), /invalid observation date/);
});
