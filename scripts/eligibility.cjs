"use strict";

// This report can block a promotion. A report entry cannot enable a title.
const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const {inputs, audit} = require("./live-worlds.cjs");

function fingerprint(w) {
  return createHash("sha256").update(JSON.stringify([
    w.id, w.name, w.maker, w.url, w.repo, w.license, w.phone, w.evidence
  ])).digest("hex");
}
function screen(data, review, focus) {
  audit(data);
  const ids = new Set(data.worlds.map(w => w.id));
  const current = new Map(data.lineup.map(g => [g.id, g]));
  const live = new Map(data.inventory.map(r => [r.id, r]));
  const priority = new Map(focus.map(r => [r.id, r]));
  assert.equal(ids.size, data.worlds.length);
  assert.equal(priority.size, focus.length);
  for (const key of [priority.keys(), Object.keys(review.qualified)]) {
    for (const id of key) assert(ids.has(id), "Unknown review candidate " + id);
  }
  const frames = ["Frame blocked", "Graphics observed", "Canvas only", "Page content only",
    "No visible content", "WebGPU required", "Load error", "Timed out"];
  return data.worlds.map(w => {
    const id = w.id, target = priority.get(id), inventory = live.get(id);
    const [hash, frame, observed = review.frameDate] = review.frames[id] ?? [];
    const checked = !!hash && hash === fingerprint(w);
    const documents = checked && review.assets[id];
    const play = checked && review.play[id];
    const qualified = review.qualified[id];
    const probe = checked && review.browser?.[id];
    if (qualified) {
      assert(checked && play && qualified.proof.length, id + ": missing current quality evidence");
      assert(documents || qualified.gap?.length > 20, id + ": missing disposition for qualified title");
      assert(target || inventory, id + ": priority check required for qualified title");
      assert(probe?.runs?.length || inventory, id + ": missing browser review");
    }
    if (target) {
      assert.equal(target.name, w.name);
      assert.equal(target.url, w.url);
      assert(checked, id + ": missing or changed priority record");
      assert(!w.repo || documents || inventory, id + ": source review required");
    }
    if (checked) {
      assert(frames.includes(frame), id + ": invalid frame evidence");
      assert(/^\d{4}-\d{2}-\d{2}$/.test(observed) && Number.isFinite(Date.parse(observed)) &&
        new Date(observed).toISOString().slice(0,10) === observed, id + ": invalid observation date");
    }
    if (documents) {
      assert.equal(w.repo, "https://github.com/" + documents.repo);
      assert(documents.note?.length > 20 && Object.keys(documents.blobs).length);
      for (const blob of Object.values(documents.blobs)) assert.match(blob, /^[a-f0-9]{40}$/);
    }
    if (inventory) {
      assert(checked, id + ": repeat review after catalog change");
      assert.equal(review.pins[id], inventory.ref, id + ": changed active revision requires review");
    }
    const unavailable = current.get(id)?.disabled === true;
    const disposition = inventory ? (unavailable ? "paused" : "reviewed build") : "external";
    const code = w.license?.spdx ?? play?.code ?? (w.repo ? "grant unverified" : "no verified source");
    const assets = inventory ? inventory.assetEvidence :
      documents ? documents.note : qualified?.gap ?? (!w.repo ? "No verified source or redistribution permission. Link only." :
      "No reviewed asset inventory. No activation.");
    return {
      id, name: w.name, url: w.url, repo: w.repo, code, phoneClaim: w.phone || "unknown",
      disposition, priority: !!target, frame: checked ? frame : "unreviewed",
      frameDate: checked ? observed : undefined, play: play || undefined,
      browser: probe || undefined,
      qualifiedOn: qualified ? review.reviewed : undefined, proof: qualified?.proof,
      assets, assetDate: documents || qualified ? review.reviewed : undefined,
      evidence: documents ? documents.blobs : undefined, revision: inventory?.ref
    };
  });
}
function summarize(rows) {
  const count = f => rows.filter(f).length;
  return {worlds: rows.length, active: count(r => r.disposition === "reviewed build"),
    external: count(r => r.disposition === "external"), paused: count(r => r.disposition === "paused"),
    unscreened: count(r => r.frame === "unreviewed"), qualified: count(r => r.qualifiedOn),
    qualifiedWithDocs: count(r => r.qualifiedOn && r.evidence), priority: count(r => r.priority),
    priorityWithDocs: count(r => r.priority && r.evidence),
    priorityWithoutSource: count(r => r.priority && !r.repo),
    additionalDocs: count(r => !r.priority && r.evidence)};
}
const load = () => [inputs(), require("../review/eligibility.json"), require("../review/probes.json")];
module.exports = {fingerprint, screen, summarize, load};
if (require.main === module) {
  const rows = screen(...load());
  const arg = process.argv[2];
  const result = !arg ? summarize(rows) : arg === "--all" ? rows :
    arg === "--qualified" ? rows.filter(r => r.qualifiedOn) : rows.find(r => r.id === arg);
  assert(result, "Use --all or a known world ID");
  console.log(JSON.stringify(result, null, 2));
}
