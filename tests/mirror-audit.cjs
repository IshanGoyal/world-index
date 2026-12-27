"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const audit = require("../docs/mirror-audit.json");
const releases = require("../data/creator-mirrors.json");
const roster = require("../src/hosted-list.js");
const gitId = /^[a-f0-9]{40}$/;

test("every creator has a source review or is explicitly excluded pending review", () => {
  assert.match(audit.hostedListBlob, gitId);
  const byId = new Map(audit.worlds.map(w => [w.id,w]));
  assert.equal(byId.size, audit.worlds.length, "duplicate review");
  const pending=new Set(audit.pendingReview);
  assert.equal(pending.size,audit.pendingReview.length);
  assert.equal(byId.size+pending.size,roster.length);
  for(const id of pending){
    assert(!byId.has(id) && roster.some(g=>g.id===id));
    assert(!releases.some(g=>g.id===id));
  }
  for (const game of roster) {
    if(pending.has(game.id))continue;
    const row = byId.get(game.id);
    assert(row, "missing mirror review for "+game.id);
    assert.equal(row.name, game.name);
    assert.equal(row.hostedUrl, game.hostedUrl);
    assert.equal(row.creatorSource, game.creatorSource);
    if (game.repo) assert.equal("https://github.com/"+row.repo, game.repo);
    assert(Object.hasOwn(audit.decisions,row.decision));
    assert(row.note.trim().length > 35);
    if (!row.repo) {
      assert.equal(row.decision, "unverified");
      assert.equal(row.license, null);
      continue;
    }
    assert.match(row.repo, /^[\w.-]+\/[\w.-]+$/);
    assert.match(row.ref, gitId);
    assert(Object.keys(row.evidence).length);
    for (const [path,blob] of Object.entries(row.evidence)) {
      assert.match(path, /^[\w.-]+(?:\/[\w.-]+)*$/);
      assert(!path.includes(".."));
      assert.match(blob, gitId);
    }
    if (row.license) assert(row.evidence.LICENSE || row.evidence["LICENSE.md"]);
    else assert(["unverified","no-grant"].includes(row.decision));
  }
});

test("only the audited releases and their exact notice files can enter the creator mirror", () => {
  const candidates = audit.worlds.filter(w => w.decision === "candidate");
  assert.deepEqual(releases.map(r => r.id).sort(), candidates.map(w => w.id).sort());
  for (const r of releases) {
    const row = candidates.find(w => w.id === r.id);
    assert.equal(row.repo,r.repo);
    assert.equal(row.ref,r.ref);
    assert.equal(row.hostedUrl,r.hostedUrl);
    assert.equal(row.license,"MIT");
    assert.equal(row.evidence[r.entry[0]], r.entry[1]);
    assert(r.notices.some(([path,hash]) => path === "LICENSE" && hash === row.evidence.LICENSE));
    for (const [path,hash,repo] of r.notices) {
      if (!repo || repo === row.repo) assert.equal(row.evidence[path], hash);
    }
    if (row.evidence["LICENSE-ASSETS.md"]) {
      assert(r.notices.some(f => f[0] === "LICENSE-ASSETS.md"));
      assert.match(r.credit,/CC BY 4\.0/);
    }
  }
});
