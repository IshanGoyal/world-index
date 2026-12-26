"use strict";

// The inventory records the scope of a manual review, not a grant of rights.
// Check each revision's code, assets and notices independently before editing
// live-worlds.json. Never regenerate it from the catalog or from the player.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { evidence } = require("./credits.cjs");
const read = (path) => readFileSync(join(__dirname, "..", path), "utf8");
const hash = /^[0-9a-f]{40}$/;
const repoName = /^[\w-]+\/[\w-]+(?:\.[\w-]+)*$/;
const localPath = /^(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*$/;
const blobURL = (repo, ref) => `https://github.com/${repo}/blob/${ref}/`;

function inputs() {
  const data = read("data/catalog.js").split("const catalog = ")[1];
  return {
    worlds: JSON.parse(data.trim().replace(/;$/, "")).worlds,
    lineup: require("../src/player.js").lineup,
    inventory: JSON.parse(read("scripts/live-worlds.json")),
    credits: read("TOUR.md").replaceAll("\r\n", "\n"),
  };
}

function checkBuild(game, record, section) {
  const { id, repo, ref, files, credit, start } = game;
  assert.deepEqual({ repo, ref, files, credit, start }, {
    repo: record.repo, ref: record.ref, files: record.files, credit: record.credit, start: record.start,
  }, `${id}: build differs from the reviewed inventory`);
  assert.match(repo, repoName);
  assert.match(ref, hash, `${id}: require a full commit`);
  assert(Array.isArray(files) && files.length && files[0][0].endsWith(".html"), `${id}: HTML first`);
  const seen = new Set();
  for (const tuple of files) {
    assert(Array.isArray(tuple) && [2, 4].includes(tuple.length), `${id}: invalid file descriptor`);
    const [path, blob, owner = repo, revision = ref] = tuple;
    assert.match(path, localPath, `${id}: unsafe file path`);
    assert.match(blob, hash, `${id}: require a full blob id`);
    assert.match(owner, repoName);
    // The original Madrid build fetches a release tag. Only its exact
    // reviewed Git blob can run. A moved tag will fail the byte check.
    const three128 = id === "578a079f09ec" && owner === "mrdoob/three.js" &&
      revision === "r128" && path === "build/three.min.js" &&
      blob === "b14f47c0908bab15e890b468d53bb07db0be3a18";
    if (!three128) assert.match(revision, hash, `${id}: mutable dependency revision`);
    const link = blobURL(owner, revision) + path;
    assert(!seen.has(link), `${id}: duplicate file`);
    seen.add(link);
    assert(section.includes(`](${link})`), `${id}: missing file credit for ${path}`);
  }
  assert.deepEqual(record.sandbox, id === "573e980c10b0"
    ? ["allow-scripts", "allow-pointer-lock"] : ["allow-scripts"], `${id}: unexpected privileges`);
  if (game.disabled !== undefined) assert.equal(typeof game.disabled, "boolean");
}

function audit({ worlds, lineup, inventory, credits }) {
  assert(Array.isArray(inventory) && inventory.length, "empty live review");
  assert.deepEqual(lineup.map(g => g.id).sort(), inventory.map(r => r.id).sort(),
    "live lineup must equal the reviewed inventory, including disabled stops");
  for (const field of ["id", "credit"])
    assert.equal(new Set(inventory.map(r => r[field])).size, inventory.length, `duplicate ${field}`);
  const sections = credits.split(/^## /m);
  const notices = sections.find(s => s.startsWith("MIT notices\n"));
  assert(notices?.includes("Permission is hereby granted") && notices.includes("THE SOFTWARE IS PROVIDED"),
    "missing MIT notices or terms");
  for (const r of inventory) {
    assert.match(r.id, /^[0-9a-f]{12}$/);
    assert.match(r.credit, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    const matches = worlds.filter(w => w.id === r.id);
    assert.equal(matches.length, 1, `${r.id}: expected one catalog listing`);
    const [w] = matches;
    assert.equal(evidence(w), "repo", `${r.id}: need direct repository evidence`);
    assert.equal(w.repo, "https://github.com/" + r.repo);
    for (const k of ["name", "maker", "url"]) assert.equal(w[k], r[k], `${r.id}: changed ${k}`);
    const url = new URL(w.url);
    assert(url.protocol === "https:" && !url.username && !url.password, `${r.id}: invalid original URL`);
    assert.equal(r.spdx, "MIT", "review new license terms before extending live play");
    assert.equal(w.license?.spdx, r.spdx, `${r.id}: missing or changed code license`);
    assert(w.license.url.endsWith("/LICENSE"), `${r.id}: code license file changed`);
    const blocks = sections.filter(s => s.split("\n")[0].toLowerCase().replaceAll(" ", "-") === r.credit);
    assert.equal(blocks.length, 1, `${r.id}: missing or duplicate credit section`);
    const [section] = blocks;
    assert(section.includes(`[${w.name}](${w.url})`) && section.includes(w.maker),
      `${r.id}: missing creator or original link`);
    assert(r.notice?.startsWith("Copyright ") && notices.includes(r.notice), `${r.id}: missing notice`);
    const base = blobURL(r.repo, r.ref);
    assert(section.includes(`](${base}LICENSE)`), `${r.id}: missing pinned license`);
    assert(Array.isArray(r.assetEvidence) && r.assetEvidence.some(s => !s.startsWith("https://")),
      `${r.id}: need separate, revision-specific asset evidence`);
    for (const link of r.assetEvidence) {
      if (!link.startsWith("https://")) assert.match(link.split("#")[0], localPath);
      const target = link.startsWith("https://") ? link : base + link;
      assert(target !== base + "LICENSE" && section.includes(`](${target})`),
        `${r.id}: missing asset credit ${link}`);
    }
    checkBuild(lineup.find(g => g.id === r.id), r, section);
  }
  return inventory.length;
}

module.exports = { inputs, audit };
if (require.main === module) console.log("Reviewed live builds checked:", audit(inputs()));
